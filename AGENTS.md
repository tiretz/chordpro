# Commit Messages

When asked to generate a commit message, return exactly one complete message. Do not include alternatives, a heading, explanatory text, or a code fence; the response should be ready to paste into the commit message box.

Write commit messages using the Conventional Commits format:

```text
<type>[optional scope][!]: <description>

[optional body]

[optional footer(s)]
```

Use a concise, lowercase type that describes the change. Prefer these types:

- `feat`: add user-facing functionality
- `fix`: correct a bug
- `docs`: documentation-only changes
- `style`: formatting or other non-functional style changes
- `refactor`: restructure code without changing behavior
- `perf`: improve performance
- `test`: add or update tests
- `build`: change build system or dependencies
- `ci`: change CI configuration
- `chore`: maintenance that does not fit another type
- `revert`: revert an earlier commit

Add an optional scope in parentheses when it helps identify the affected area, such as `feat(editor): ...`. Write the description in the imperative mood, keep it brief, and do not end it with a period.

Mark a breaking change with `!` before the colon, for example `feat(api)!: ...`, and explain the impact in the body or a `BREAKING CHANGE:` footer. Use a body for necessary context and footers for issue references or breaking-change details.

Generate the message from the actual changes being committed. Do not claim unrelated work, and do not add a body or footer when it adds no useful information.
