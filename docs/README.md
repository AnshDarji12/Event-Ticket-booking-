# Documentation

Use this page as the entry point to the system documentation. Start with the repository
[README](../README.md) for a quick project overview and local startup.

## Guides

| Document | What it covers | Intended reader |
| --- | --- | --- |
| [Architecture](./ARCHITECTURE.md) | Components, boundaries, data model, booking invariants, assistant flow, and design trade-offs | Developers and reviewers |
| [API reference](./API.md) | Authentication, endpoint contracts, validation, responses, and examples | Frontend developers and API consumers |
| [Operations](./OPERATIONS.md) | Local setup, environment variables, migrations, seeding, Docker, security, and troubleshooting | Developers and operators |
| [Testing](./TESTING.md) | TDD approach, test database safety, commands, and CI checks | Contributors and reviewers |
| [Requirements](./REQUIREMENTS.md) | Assessment requirements and traceability to implementation and tests | Reviewers |
| [Project structure](./PROJECT_STRUCTURE.md) | Repository map and change ownership | Contributors |
| [Submission checklist](./SUBMISSION_CHECKLIST.md) | Evidence and assessment deliverables to verify before submission | Project owner |
| [Editable architecture diagram](./architecture.excalidraw) | Visual system overview; open in Excalidraw | All readers |

The [frontend guide](../frontend/README.md) describes the SPA and its local development
workflow. AI prompt exports belong in `prompts/`; see [prompts/README.md](../prompts/README.md)
for the assessment's raw-history requirements.

## Documentation maintenance

- Treat source code, schemas, migrations, Compose configuration, and CI workflows as the source
  of truth. Update the relevant guide in the same change as behavior or infrastructure changes.
- Keep secrets, live tokens, user data, and generated environment files out of documentation.
- Avoid static test counts and deployment claims. Record dated evidence only after actually
  running the corresponding command or deployment.
- Keep API examples aligned with `backend/src/schemas/`, controllers, and response mappers.
- Keep AI usage descriptions personal and truthful; never replace the required raw history with
  a summary.
