# Security

## Reporting a vulnerability

Please report security problems privately, not in a public issue:
[open a private report](https://github.com/jaehwant/semantic-morph/security/advisories/new)
(the repository's **Security** tab → **Report a vulnerability**).

Include the version, what an attacker can do, and the smallest screen description (JSON) or code that shows it.
This is a small project maintained in spare time: expect a first answer within about a week.

## Supported versions

Only the latest release on npm receives fixes while the project is pre-1.0.

## What counts

semantic-morph renders screens written by a model, so model output is treated as untrusted input.
These are in scope:

- Model-written text, roles or props that end up as markup, a script, a URL, a class name or a style value
  through the core runtime, the default catalog or the React adapter
- A screen description that makes the library throw in a way a page cannot catch, or hang

Out of scope: the samples' made-up data, a catalog component written by the host application that inserts
markup itself, and anything that needs the attacker to already run script on the page.
