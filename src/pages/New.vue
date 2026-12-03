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
    updateList() {
      const { items } = this.$root.$data;
      const { id } = this.$route.params;
      const snippet = {
        name: this.nameL,
        input: this.inputL,
        code: this.codeL,
        output: this.outputL
      };

      let message;
      if (id) {
        const index = items.findIndex(item => item.id === id);
        if (index === -1) {
          return;
        }
        items.splice(index, 1, { id, ...snippet });
        message = "Updated!";
      } else {
        const newId = String(Number(items[items.length - 1].id) + 1);
        items.push({ id: newId, ...snippet });
        message = `Added! New id ${newId}`;
      }

      this.$buefy.toast.open({ message, position: "is-bottom" });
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
    typeInput(vr) {
      // Uses regex to determine object types, used for input
      if (vr === "" || vr == null) {
        return null;
      }
      if (vr.match(/^[+-]?\d+$/)) {
        return parseInt(vr);
      } else if (vr.match(/^[+-]?\d+(\.\d+)?$/)) {
        return parseFloat(vr);
        // Matches array (incomplete)
      } else if (vr.match(/^\[.+,\s*\S+\s*\]$/)) {
        return vr.slice(1, -1).split(",");
      } else {
        return vr;
      }
    },
    isString(vr) {
      return Object.prototype.toString.call(vr) === "[object String]";
    },
    isArray(vr) {
      return Object.prototype.toString.call(vr) === "[object Array]";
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
      if (this.inputL == null) {
        return null;
      }

      const lines = this.inputL.split("\n").map(line => this.typeInput(line));
      if (lines.some(line => line === null)) {
        return null;
      }

      const values = lines.map(line => {
        if (this.isString(line)) {
          return JSON.stringify(line);
        }
        if (this.isArray(line)) {
          return `[${line}]`;
        }
        return line;
      });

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
