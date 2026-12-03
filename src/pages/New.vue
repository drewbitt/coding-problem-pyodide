<template>
  <div class="container">
    <section>
      <div class="columns is-centered">
        <div class="column is-half is-vcentered">
          <div id="fields">
            <b-field>
              <template slot="label">
                <span class="has-text-white">Name</span>
              </template>
              <b-input v-model="nameL" />
            </b-field>
            <b-field>
              <template slot="label">
                <span class="has-text-white" style="padding: 0.4em"
                  >Input
                  <b-tooltip
                    label="Sets the variable 'inp' to input. Multi-line input treated as an array. Strings only need quotes in arrays."
                    style="top: 6px;"
                    multilined
                  >
                    <b-icon pack="fas" icon="info-circle" type="is-white" />
                  </b-tooltip>
                </span>
              </template>
              <textarea class="textarea" v-model="inputL" rows="4" />
            </b-field>
            <b-field>
              <template slot="label">
                <span class="has-text-white">Code</span>
              </template>
              <codemirror
                v-model="codeL"
                class="codemirror"
                :options="cmOption"
                ref="cm"
              />
            </b-field>
            <b-field>
              <template slot="label">
                <span class="has-text-white">Output</span>
              </template>
              <textarea class="textarea" v-model="outputL" readonly rows="4" />
            </b-field>
            <b-button type="button is-primary" @click="updateList"
              >Save</b-button
            >
            <b-button type="button" @click="runCode" :loading="running" outlined
              >Run</b-button
            >
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<script>
import { codemirror } from "vue-codemirror";
import { saveSnippet } from "../snippets";
// codemirror theme
import "codemirror/theme/lesser-dark.css";
import "codemirror/lib/codemirror.css";
import "codemirror/mode/python/python.js";

let pyodidePromise;

function loadPython() {
  if (!pyodidePromise) {
    pyodidePromise = window
      .loadPyodide()
      .then(async pyodide => {
        await pyodide.loadPackage("numpy");
        return pyodide;
      })
      .catch(error => {
        pyodidePromise = undefined;
        throw error;
      });
  }
  return pyodidePromise;
}

export default {
  data() {
    return {
      inputL: "",
      nameL: "",
      codeL: "",
      outputL: "",
      running: false,
      cmOption: {
        styleActiveLine: true,
        lineNumbers: true,
        mode: "text/x-python",
        theme: "lesser-dark",
        // better use of spaces for tab https://github.com/codemirror/CodeMirror/issues/988#issuecomment-549644684
        extraKeys: {
          Tab: cm => {
            if (cm.getMode().name === "null") {
              cm.execCommand("insertTab");
            } else {
              if (cm.somethingSelected()) {
                cm.execCommand("indentMore");
              } else {
                cm.execCommand("insertSoftTab");
              }
            }
          },
          Backspace: cm => {
            if (!cm.somethingSelected()) {
              let cursorsPos = cm
                .listSelections()
                .map(selection => selection.anchor);
              let indentUnit = cm.options.indentUnit;
              let shouldDelChar = false;
              for (let cursorIndex in cursorsPos) {
                let cursorPos = cursorsPos[cursorIndex];
                let indentation = cm.getStateAfter(cursorPos.line).indented;
                if (
                  !(
                    indentation !== 0 &&
                    cursorPos.ch <= indentation &&
                    cursorPos.ch % indentUnit === 0
                  )
                ) {
                  shouldDelChar = true;
                }
              }
              if (!shouldDelChar) {
                cm.execCommand("indentLess");
              } else {
                cm.execCommand("delCharBefore");
              }
            } else {
              cm.execCommand("delCharBefore");
            }
          },
          "Shift-Tab": cm => cm.execCommand("indentLess")
        }
      }
    };
  },
  components: {
    codemirror
  },
  methods: {
    async updateList() {
      const { id } = this.$route.params;
      const snippet = {
        name: this.nameL,
        input: this.inputL,
        code: this.codeL,
        output: this.outputL
      };

      try {
        const saved = await saveSnippet(id, snippet);
        this.$root.$data.items = saved.items;
        const message = id ? "Updated!" : `Added! New id ${saved.id}`;
        this.$buefy.toast.open({ message, position: "is-bottom" });
      } catch (error) {
        this.$buefy.toast.open({
          message: "Could not save to browser storage.",
          type: "is-danger",
          position: "is-bottom"
        });
      }
    },
    async runCode() {
      if (!this.codeL || this.running) {
        return;
      }

      this.running = true;
      this.outputL = "";
      const output = [];
      const decoder = new TextDecoder();
      let printed = "";
      try {
        const input = this.realInput;
        const code =
          input === null ? this.codeL : `inp = ${input}\n${this.codeL}`;
        const pyodide = await loadPython();
        if (input === null && pyodide.globals.has("inp")) {
          pyodide.globals.delete("inp");
        }

        pyodide.setStdout({
          write: buffer => {
            printed += decoder.decode(buffer, { stream: true });
            return buffer.length;
          }
        });
        let result;
        try {
          try {
            result = pyodide.runPython(code);
          } finally {
            pyodide.runPython("__import__('sys').stdout.flush()");
          }
          if (result != null) {
            output.push(String(result));
          }
        } finally {
          if (result instanceof pyodide.ffi.PyProxy) {
            result.destroy();
          }
        }
      } catch (error) {
        output.push(error.message);
      } finally {
        printed += decoder.decode();
        if (printed) {
          output.unshift(printed.replace(/\n$/, ""));
        }
        this.outputL = output.join("\n");
        this.running = false;
      }
    },
    inputLiteral(value) {
      if (/^[+-]?\d+$/.test(value)) {
        return value.replace(/^([+-]?)0+(?=\d)/, "$1");
      }
      if (/^[+-]?\d+\.\d+$/.test(value) || /^\[.+,\s*\S+\s*\]$/.test(value)) {
        return value;
      }
      return JSON.stringify(value);
    }
  },
  beforeMount() {
    const { id } = this.$route.params;
    if (!id) {
      return;
    }

    const item = this.$root.$data.items.find(item => item.id === id);
    if (!item) {
      this.$router.push("/");
      return;
    }

    this.nameL = item.name;
    this.inputL = item.input;
    this.codeL = item.code;
    this.outputL = item.output;
  },
  mounted() {
    // Override default to 100% of container
    this.$refs.cm.codemirror.setSize("100%", "100%");
  },
  computed: {
    realInput() {
      const input = (this.inputL || "").replace(/\n+$/, "");
      if (!input) {
        return null;
      }
      const values = input.split("\n").map(this.inputLiteral);
      return values.length === 1 ? values[0] : `[${values.join(",")}]`;
    }
  }
};
</script>

<style>
.codemirror {
  border: 1px solid #000000;
  height: 45vh;
  text-align: left;
}
</style>
