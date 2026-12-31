// Requirement Sources: real enterprise work rarely starts with `aief new-change`
// — it starts in a ticket or a document.
// AIEF integrates those as read-only Requirement Sources: every provider
// produces the same Normalized Requirement object, the external source is
// never modified, and everything AIEF derives lives in visible, versionable
// Change artifacts (ADR-009: no hidden state).
//
// Provider contract:
// - read-only: never write back to the source;
// - no credentials stored in the repo, ever;
// - no network calls;
// - output is always a Normalized Requirement (the shape below);
// - only providers that work are listed (Change 0192): each one has an adapter
//   in requirement-providers/index.js.
export const PROVIDERS = {
  manual: { id: "manual", summary: "human-provided requirement; AIEF creates the skeleton, you fill the facts" },
  jira: { id: "jira", summary: "Jira issue from a local export file (no network, no credentials)" }
};

export function providerList() {
  return Object.values(PROVIDERS).map((p) => `- ${p.id}: ${p.summary}`).join("\n");
}

// The Normalized Requirement: every provider maps its native shape into this
// one logical object. Fields a provider cannot fill stay empty — they are
// assumptions ([S]) until a human fills them during review.
export function emptyRequirement(provider, sourceId) {
  return {
    provider,
    sourceId,
    sourceUrl: "",
    title: "",
    description: "",
    status: "",
    priority: "",
    reporter: "",
    assignee: "",
    labels: [],
    comments: [],
    attachments: [],
    links: [],
    metadata: {},
    retrievedAt: new Date().toISOString(),
    readOnly: true
  };
}

// Tolerant flattener for Atlassian Document Format descriptions/comments.
function adfToText(node) {
  if (!node) return "";
  if (typeof node === "string") return node;
  if (Array.isArray(node)) return node.map(adfToText).join("");
  const text = node.text || "";
  const children = adfToText(node.content || []);
  return `${text}${children}${node.type === "paragraph" ? "\n" : ""}`;
}

// Map a Jira REST-shaped issue export into the Normalized Requirement.
// Mapping only, never mutation: the export file is treated as read-only data.
export function normalizeJira(raw, sourceId) {
  const requirement = emptyRequirement("jira", sourceId);
  const fields = raw.fields || raw;
  requirement.sourceUrl = typeof raw.self === "string" ? raw.self : "";
  requirement.title = fields.summary || raw.title || "";
  requirement.description = typeof fields.description === "string" ? fields.description : adfToText(fields.description).trim();
  requirement.status = fields.status?.name || "";
  requirement.priority = fields.priority?.name || "";
  requirement.reporter = fields.reporter?.displayName || fields.reporter?.name || "";
  requirement.assignee = fields.assignee?.displayName || fields.assignee?.name || "";
  requirement.labels = Array.isArray(fields.labels) ? fields.labels : [];
  requirement.comments = (fields.comment?.comments || raw.comments || []).map((c) => ({
    author: c.author?.displayName || c.author || "",
    created: c.created || "",
    body: typeof c.body === "string" ? c.body : adfToText(c.body).trim()
  }));
  requirement.attachments = (fields.attachment || []).map((a) => a.filename || a.name || "").filter(Boolean);
  requirement.links = (fields.issuelinks || []).map((l) => l.outwardIssue?.key || l.inwardIssue?.key || "").filter(Boolean);
  requirement.metadata = { project: fields.project?.key || "", issueType: fields.issuetype?.name || "" };
  return requirement;
}
