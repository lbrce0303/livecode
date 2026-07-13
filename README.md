# AlgoFlow

An animated C++ data-structure execution visualizer built with React, Vite, Framer Motion, and a Vercel serverless API.

## Run locally

```bash
npm install
npm run dev
```

Use `npm.cmd` in Windows PowerShell when the execution policy blocks `npm`.

## Deploy on Vercel

1. Push this folder to a GitHub repository.
2. Import the repository in Vercel.
3. Keep the detected Vite build command: `npm run build`.
4. Deploy — no environment variables are needed.

The included `/api/execute` function parses common `vector`, `stack`, and linked-list operation patterns and returns replay frames. If the API is unavailable during local development, the UI uses the same parser in-browser so the visualizer remains usable.

## Supported visualized operations

- `vector<int>`: `push_back`, `pop_back`, `size`, and basic `cout`
- `stack<int>`: `push`, `pop`, and basic `cout`
- Linked-list-style code: `insertEnd`, `append`, `deleteEnd`, and `pop_front`

This is intentionally frame-based, so the API can later be replaced with a complete C++ parsing/execution service without changing the animation UI.
