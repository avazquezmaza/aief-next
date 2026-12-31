// The adapter registry. enrich.js calls only retrieveRequirement() and never
// branches on a provider name: a new provider is one file here, one entry in
// ADAPTERS and one line in ../requirement.js.
import * as manual from "./manual.js";
import * as jira from "./jira.js";

const ADAPTERS = { manual, jira };

export function hasAdapter(provider) {
  return Object.hasOwn(ADAPTERS, provider);
}

export function implementedProviders() {
  return Object.keys(ADAPTERS);
}

export function retrieveRequirement(provider, sourceId, options = {}) {
  if (!hasAdapter(provider)) throw new Error(`No requirement provider adapter registered for "${provider}".`);
  return ADAPTERS[provider].retrieve(sourceId, options);
}
