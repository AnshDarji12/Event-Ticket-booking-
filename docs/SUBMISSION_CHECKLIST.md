# Assessment submission checklist

This checklist is a preparation aid, not proof that an item has been completed. Re-check each
item against the assessment instructions and the final repository state immediately before
submission.

## Application and evidence

- [ ] Start the documented system from a clean checkout and verify registration/login, event
      search, booking, cancellation, and admin workflows.
- [ ] Run backend lint, typecheck, build, Prisma validation, tests, and coverage; record the
      actual final output and date as the test report. Do not reuse a historical test count.
- [ ] Build the frontend and test its responsive UI in the target browsers.
- [ ] Add genuine screenshots of the final application to the repository and link them in the
      README. Do not use mockups as evidence of a running app.
- [ ] Review the assessment's framework requirements. The current frontend uses custom CSS and
      does not declare Tailwind in `frontend/package.json`; resolve this gap or confirm the
      evaluator accepts the current styling approach.

## AI transparency

- [ ] Complete the README's **My AI Usage** section with every AI tool actually used, how it was
      used, what you reviewed or changed, and your own reflection.
- [ ] Add the complete, unedited export for every assessment-related AI session to `prompts/`,
      or provide the complete conversation when a tool cannot export it.
- [ ] Do not substitute summaries for raw transcripts. Redact only credentials, personal
      information, and local paths as permitted by the assessment.
- [ ] Review prompt exports and screenshots for secrets. Rotate any credential that has been
      exposed.

## Repository and delivery

- [ ] Verify the repository is the required fresh repository and that its first commit meets the
      assessment's date requirement.
- [ ] Inspect the actual commit history for small, descriptive commits and evidence supporting
      the Red–Green–Refactor claim. Add AI co-author trailers where required by the assessment.
- [ ] Confirm every required file is committed and no `.env`, API key, database dump, generated
      build output, or private user data is included.
- [ ] Provide the public repository URL or create and verify a Git bundle after committing all
      work.
- [ ] If deploying, add the live URL and document the deployed environment. Deployment is
      optional in the assessment; do not imply this repository is live unless verified.

## Known documentation-state reminders

The repository's `prompts/README.md` currently says there are no raw exports. The README's AI
usage section must be completed from the project owner's real experience; documentation cannot
reconstruct or certify missing chat history. The tests and screenshot checklist above require
fresh evidence and are intentionally not marked complete here.
