# Security Policy

[中文版](SECURITY.zh.md)

## Supported versions

Only the most recent release gets fixes. AgentCanvas is before 1.0 and nothing is backported.

## Reporting a vulnerability

Report privately through GitHub's ["Report a vulnerability"](https://github.com/Prism-Shadow/agent-canvas/security/advisories/new) form. Only the maintainers see it. Do not open a public issue or pull request for a security problem.

Send the shortest reply that shows the problem, the version, and the host around it if it matters. Leave out keys and private text. We are a small team: expect an answer in days.

## What counts

A reply is untrusted text. It can hold words from a web page, a file or anybody else, and whoever writes it may know this code. These are vulnerabilities:

- **Script.** Anything in a reply that runs as code.
- **HTML and styles.** A reply that puts its own markup or styles into the page, or draws outside its own area.
- **Links.** A link that opens anything but `http`, `https` or `mailto`, or that says it goes somewhere else than it does.
- **Network.** A reply that causes a request just by being shown.
- **Answers.** Text handed to the host as the reader's answer without a click or a key of the reader.
- **Resources.** A short reply that blocks the page or fills its memory, past the limits in the design.

These are not:

- False statements in a reply. AgentCanvas draws what the model wrote.
- What a host does with the text it is handed, or with a Markdown renderer of its own.
- A flaw in a dependency that a reply cannot reach. Report that one to its maintainers.
