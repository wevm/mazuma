# Rules

Uphill writes these rules from each metric's `description`. Write code that meets them. `uphill` scores each metric against its target, and `uphill --compare HEAD --compact` lists what a change made worse.

## Style

- Keep each function to 70 physical lines or fewer, including its signature.
- Split long functions. Each line removed from a function shows in comparisons. At most 70.
- Keep each line to 100 columns or fewer.
- Write each comment as a sentence that starts with a capital letter and ends with a full stop or a colon.
- Indent Blood with 4 spaces.
- Name Blood files in `snake_case`.
- Write `pub` or `priv` on every item. Leave nothing bare.
- Leave no trailing whitespace, blank lines at the end, or conflict markers in a tracked text file (`git diff --check`).
- Start each GitHub workflow with `name` and `on`, then list its other top-level keys in alphabetical order.

## Correctness

- Fix every warning and answer every advice finding of `blood lint`.
- Do not write a function that calls itself. Use a loop with a bound that a reader can check.
- Assert preconditions, postconditions, and invariants, with at least two assertions per function on average. At least 2.
- Check one condition in each assertion: `assert(a); assert(b);`, not `assert(a and b)`.
- Write no `std.Unsafe` outside a host boundary.
- Keep each file parseable without syntax recovery.
- Use explicitly sized integers in Rust and Zig, such as `u32`, not `usize`.

## Architecture

- Do not let sibling modules use each other in a circle.
- Give each module a narrow interface. Show seven functions or fewer, or hide more than the module shows.
- Do not let the types of two modules know each other in a circle. Keep each circle of types to seven types or fewer.
- Keep a type's fields private to its module. Code outside may read a value, but not write, index, or call a method on a field.

## Testing

- Write end-to-end, integration, and simulation tests only. Drive each through a public entry, never a `priv` function.
- Name each test with a sentence that states the behavior.

## Configuration

- Declare no runtime dependencies in a manifest.

## Documentation

- Keep each sentence in a paragraph to 25 words or fewer.
- Keep each paragraph to about 40 words, and never more than 50.
- Keep each paragraph to six sentences or fewer.
- Use the active voice. Avoid passive phrases such as "is processed" (write-good `passive`).
- Use the short word instead of a wordy phrase, such as "to" for "in order to" (write-good `tooWordy`).
- Avoid weasel words such as "very" (write-good `weasel`).
- Write about the code, not the reader. Avoid "you", "your", and "yourself".
- Use precise verbs such as "returns" or "reports", not get, give, hand, know, say, see, or tell.
- Use the imperative, simple present, simple past, or simple future. Do not use a progressive or perfect form.
- Write "for example" and "that is" instead of "e.g.", "i.e.", and "etc.".
- Do not use semicolons in prose. Split the sentence, or use a comma, colon, or parenthesis.
- Do not use em dashes in prose. Split the sentence, or use a comma, colon, or parenthesis.
- Do not use emoji in prose.
- Write headings in Title Case. Lowercase minor words unless they begin or end the heading.
- Keep every heading to fewer than four words.

## Commits

- Start each commit header with a conventional type, such as `feat:` or `fix:`, and a subject (commitlint `type-enum`, `type-case`, `type-empty`, and `subject-empty`).
- Start each subject in lowercase (commitlint `subject-case`).
- End each subject without a period (commitlint `subject-full-stop`).
- Keep each commit header to 100 characters or fewer (commitlint `header-max-length`).
- Put a blank line before the body and the footer, and wrap them at 100 characters (commitlint `body-leading-blank`, `body-max-line-length`, and the matching footer rules).
- State the change in the subject, not the reason. Leave out "because", "so that", and "in order to".
- Open each subject with a verb in its base form, such as "add", not "adds" or "added".
- Add or edit a test source file in each `fix:` commit.
- Write each changeset as one sentence that opens with a past-tense verb, such as "Added".
- Do not commit build output, installed packages, or `.env` files.
