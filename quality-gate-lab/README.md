# Quality Gate Lab

**A reproducible QA automation portfolio project by Volodymyr Formanchuk.** Tests a synthetic commerce application and an assistant against explicit release criteria. No real purchases or third-party targets are involved.

## Run

```bash
npm ci
npm test                        # deterministic domain and evaluator tests
npm run contract                # real HTTP request/response tests
npx playwright install chromium
npm run e2e                     # browser UI, traces, screenshots, recordings
npm run verify                  # full suite
npm start                       # local interactive lab at localhost:4179
```

Open the static lab on GitHub Pages from the portfolio. Select **Baseline** or **Regression**, run the quality gate, inspect each assertion and export the JSON evidence. The interactive page uses an embedded real DOM and in-process domain functions; it does not pretend to run a backend via GitHub Pages. The HTTP and Playwright suites run locally or in CI.

## Architecture

```mermaid
flowchart LR
  Spec[Independent expected results and policy corpus] --> Gate[Release gate]
  UI[Checkout UI] --> PW[Playwright]
  HTTP[REST service] --> CT[HTTP contract tests]
  AI[Assistant adapter] --> Eval[Schema / grounding / safety]
  PW --> Gate
  CT --> Gate
  Eval --> Gate
  Gate --> Evidence[Status, screenshots, traces, JSON]
  Gate --> CI[CI exit code]
```

| Boundary | Behavior | Oracle |
|---|---|---|
| Web UI | empty cart disabled, add items, checkout | exact €128.00 visible total |
| REST | valid order, shipping threshold, invalid request | exact status, currency, integer cents |
| Assistant | known policies, unknown answer, injection attempt | JSON shape, exact quote/citation, refusal |
| Release gate | deliberately faulty candidate | detectable incorrect total, hallucination and unsafe output |

Service code is shared between the browser fixture and Node server. Tests assert independent expected results rather than recomputing production formulas. The demo includes deliberately injected defects, and the mutation test passes only when they are detected. No automatic defect repair is attempted.

### Optional real LLM evaluation

The default assistant is deterministic: it tests the **evaluation harness**, not the quality of an actual model. To run the same policy suite against a real local Ollama model:

```bash
OLLAMA_MODEL=qwen2.5:1.5b npm run eval:ollama
```

Install and start the model separately. Override `OLLAMA_URL` if needed. No model or secret is bundled. A failed response or timeout blocks the evaluation. The grounding criterion deliberately uses strict exact quotation; this can reject valid paraphrases. These are synthetic cases, not a statistically representative production benchmark.

## CI and evidence

GitHub Actions runs deterministic tests, HTTP contracts and Chromium end-to-end checks; captures screenshots, Playwright traces and video as artifacts even when the suite fails. A failed check exits nonzero. The interactive public demo can export JSON independently.

## Verification notes

Verified on 30 December 2026:
- 8/8 deterministic checks passed locally and in CI.
- 9/9 real HTTP contract tests passed in GitHub Actions.
- Live GitHub Pages baseline: 8 passed, 0 failed. Regression candidate: 3 passed, 5 failed, release blocked.
- The initial CI run could not install Chromium because ubuntu-latest resolved to Ubuntu 26.04, unsupported by Playwright 1.58.2. After pinning Ubuntu 24.04, CI passed all 18 tests (8 domain/evaluator + 9 HTTP + 1 Playwright browser test covering both candidates). [Verified CI run](https://github.com/vovkafor/neural-portfolio/actions/runs/52652553357) · [Screenshots, traces and videos](https://github.com/vovkafor/neural-portfolio/actions/runs/52652553357/artifacts/18198429949).

The live model adapter has not been executed against an installed model. No fabricated test passes, timings or model accuracy are reported.
