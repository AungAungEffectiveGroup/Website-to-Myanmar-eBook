# MM Extract TODO

- [x] **Deliver the Source → Review → Export workflow in the supplied dark visual style.** The mobile screen must use a near-black canvas, numbered three-step progress rail, cobalt active state, warm source badge, soft white cards, and portrait-first one-handed spacing.
- [x] **Implement documentation URL input and validation.** The source card must accept a documentation URL, require `http://` or `https://`, show Burmese inline guidance for malformed input, and keep the URL editable for retry.
- [x] **Fix the reported link extraction failure path.** The extractor must use a timeout, inspect response status/content type/body before parsing, and explain in Burmese when an HTML page is returned where JSON was expected, including the technical detail `JSON Parse error: Unexpected character: <` when applicable.
- [x] **Show recoverable extraction states.** The app must show loading while extracting, a clear error alert with retry, status/content-type details, and a sample-content fallback so the screen remains useful when a network request is blocked.
- [x] **Provide review outputs.** After a successful or fallback extraction, the app must show extracted content and support Related pages, Myanmar translation, and PowerPoint-ready tabs.
- [x] **Provide visible export completion feedback.** The export control must transition to a visible ready/completed state without relying on a web-only no-op alert.
- [x] **Validate the project.** TypeScript diagnostics and the project check must pass, the declared Metro preview must start, and the mobile-sized preview must render the completed UI.
