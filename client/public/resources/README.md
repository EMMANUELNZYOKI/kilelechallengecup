# Code-managed public resources

Place approved PDF documents in this directory or one of its subdirectories, then add a matching entry to `client/src/lib/code-resources.ts`.

Example:

```ts
{
  id: "football-rules-2027",
  title: "Kilele Football Rules 2027",
  description: "Eligibility, format, match operations, discipline and awards.",
  category: "Tournament Documents",
  publishedAt: "2027-01-15",
  filePath: "/resources/tournament/kilele-football-rules-2027.pdf",
}
```

Only documents with an approved public status should be added here. Commit the PDF and manifest entry together so the page and its download link stay in sync.
