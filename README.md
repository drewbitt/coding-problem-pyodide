# coding-problem-pyodide

Run Python snippets or problems entirely in the browser with [Pyodide](https://pyodide.org/). The app keeps saved snippets for the current page session.

The first run downloads the Python runtime and NumPy from jsDelivr. To include other [Pyodide packages](https://pyodide.org/en/stable/usage/packages-in-pyodide.html), add them to `loadPackage()` in `src/pages/New.vue`.

![Example code page](public/photos/example.png)

Output shows printed text, the value of a final expression, and Python errors.

## Project setup

Use Node.js 22.12+ and Yarn Classic.

```
yarn install --frozen-lockfile
```

### Compiles and hot-reloads for development

```
yarn run serve
```

### Compiles and minifies for production

```
yarn run build
```
