# Claude on Mitz & Simz: Hold the Line

Read `AGENTS.md` first. It holds the rules for every agent on this repo, Claude included. Then read `HANDOVER.md`.

What's specific to Claude:
- **Another agent works here too.** Since December 2026 an OpenAI agent has been working on the visuals. Before you change anything:
  - pull `main`;
  - read `HANDOVER.md`;
  - look at the commits since your last session, and the open pull requests (`openai/*` branches).
- **Pull requests as before.** You may merge your own once the gate passes.
- **Reviewing OpenAI's pull requests.** When Pete asks you to review one:
  - run the gate;
  - check it against `AGENTS.md`: shared-file owners, nothing from other sites, the storage prefix, escaping, no version bump;
  - look at its screenshots;
  - comment on the pull request with what you found.

  Merge it only if Pete has said to.
- **Don't quietly undo another agent's work.** If you need to undo or rewrite it, say so in your pull request and in `HANDOVER.md`.
- **After each piece of work,** add your entry to `HANDOVER.md`, and take your files off its "In progress" list once they're merged.
