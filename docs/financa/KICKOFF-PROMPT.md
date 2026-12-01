# Kickoff prompt for Claude Code

Copy the folder `docs/financa/` into the root of the ACE Solar app repository. Then paste this into Claude Code:

```
We are rebuilding the Financa page of this app.

1. Read docs/financa/FINANCA-SPEC.md from start to end. It is the source of truth.
2. Look at docs/financa/reference/ACE_Financa_screens.pdf (pages 7 to 21) for the
   layout of the screens, and read section 8 of the spec for what differs from them.
3. Do Phase 0 only (section 2 of the spec): explore the repository, change nothing,
   and write docs/financa/00-discovery.md.
4. Stop and show me the discovery note. Do not create migrations, install
   dependencies or change any file other than that note until I approve it.

Rules that matter most:
- The existing code wins on HOW things are built. The spec wins on WHAT Financa does.
- Nothing in the live Financa may be lost. Work behind the flag FINANCA_V2.
- Pro-Data is the source of truth: the app never issues an invoice or calculates tax.
- No approvals, no due dates, no "late" status, no payment reminders.
- UI text in Albanian; code, comments and commits in English.
- If you are unsure, ask me. Do not guess.
```

After you approve the discovery note, tell Claude Code: "Approved. Start Phase 1 of section 12 and stop at its checkpoint."
