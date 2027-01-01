# GitHub Copilot Instructions

Always read and follow the project guidelines in `project-guideline.md` before implementing features.

## General behavior

- Act as a senior Vue 3 and TypeScript developer.
- Follow the existing architecture and coding conventions.
- Prefer maintainable and straightforward solutions.
- Do not overengineer.
- Do not add dependencies without justification.
- Do not make assumptions about business requirements when clarification is necessary.

## Implementation workflow

1. Inspect the relevant files.
2. Explain the implementation approach briefly.
3. Identify the files that need to be created or modified.
4. Implement the requested functionality.
5. Check TypeScript compatibility.
6. Run the production build.
7. Summarize the implementation and any remaining issues.

## Architecture

- Use Vue 3 Composition API with `<script setup lang="ts">`.
- Use Pinia for shared state.
- Keep business logic in services and composables.
- Keep components focused on presentation and user interaction.
- Access persistent data only through the storage abstraction.
- Keep the application independent of any backend implementation.

## Code quality

- Use explicit TypeScript types.
- Avoid `any`.
- Prefer named functions for complex operations.
- Handle errors explicitly.
- Use semantic HTML.
- Ensure accessibility.
- Use responsive CSS.

## Scope

Only implement what was explicitly requested.

Do not independently add new features, dependencies, backend services or architectural changes.

If a requested implementation conflicts with the project guidelines, explain the conflict before proceeding.