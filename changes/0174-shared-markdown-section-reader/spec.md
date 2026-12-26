# Specification

## Goal

One reader decides where a `##` section starts and ends. Each consumer states its own rule on top.

## Requirements

- R1: The baseline is recorded with unmodified 4.3.0 code and can be reproduced.
- R2: The shared reader is pure, has no dependencies, and returns headings and sections with their
  position in the original text, so that a caller can also edit a section.
- R3: Text inside code blocks is read like any other text, as in 4.3.0.
- R4: Each consumer keeps its exact current result, including known defects.
- R5: External projects are only read. This repository holds totals, never their names, paths or text.
- R6: The replaced readers stay available, unused by the product, until ADR-014 is satisfied.
- R7: A `(human)` or `(review)` criterion blocks as in 4.3.0 when its heading is split in two lines, or when
  a lone carriage return, U+2028 or U+2029 is next to it.

## Acceptance Criteria

- [x] Baseline recorded before any code change (R1).
- [x] The shared reader has unit tests for headings, nesting, bullets, checkboxes, code blocks, CRLF,
      empty and repeated sections (R2, R3).
- [x] The six consumers use it, and the corpus comparison shows no differences (R4).
- [x] Old and new readers agree on generated documents; any exception is listed in evidence.md (R4).
- [x] No external project was modified, and none can be identified from this repository (R5).
- [x] A split Acceptance Criteria heading blocks `close` and `--strict` as a normal one does (R7).
- [x] Each of those three characters next to the heading is tested with open and checked approvals (R7).
- [x] The old readers remain, with a written removal proposal (R6).
