# Privacy and consent

Only use your own voice or a recording whose speaker explicitly authorizes cloning and the intended distribution. Do not impersonate someone or present synthetic speech as their live recording. Clearly label AI narration.

The browser reads files through local File and Blob APIs. Scripts, PCM, embeddings, decoded frames, OCR and exports stay within the browser. During local integration tests the page requested application assets and model files. No personal media POST or external inference request was observed. The host still receives ordinary requests and authentication information. The site adds no analytics or generation history.

Worker memory holds the current speaker. Replacing or removing a reference, cancelling, or resetting releases the inference worker. Script edits invalidate narration and output. File replacement invalidates dependent results. Temporary object URLs are revoked on replacement or unmount. Export uses immutable blob chunks, which the browser can back with temporary disk storage. Browser-managed caches retain model bytes and application resources. Clearing site data removes them and forces another download.

A reset reloads the page. Browser memory reclamation is asynchronous. Closing or resetting does not erase downloaded files, device backups, operating system swap, browser crash recovery or other copies outside the application. On shared computers, remove downloads and sign out. No secure erasure guarantee.
