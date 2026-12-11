# Volodymyr Formanchuk · AI / LLM Engineer

[Open the interactive portfolio](https://vovkafor.github.io/neural-portfolio/)

A WebGL portfolio featuring a glass cube with an interactive particle sculpture, seven AI engineering projects, and contact links. Open **Index** to browse the projects without scrolling through the 3D scenes.

## Run locally

```sh
npm ci
npm test
npm run build
python3 tools/serve.py
```

Open http://127.0.0.1:4178/. GitHub Pages serves the static files from the `gh-pages` branch. The browser handles project search locally. The Ollama integration is optional and requires a local service.
