<template>
  <div class="columns is-centered">
    <!--- Using root data for now instead of state-->
    <ul>
      <h1>All Projects</h1>
      <li
        v-for="item in this.$root.$data.items"
        :key="item.id"
        style="margin: 10px;"
      >
        <router-link
          class="button is-dark is-medium is-fullwidth"
          :to="{ name: 'item', params: { id: item.id } }"
          >{{ (item.name || "").trim() || "Untitled" }}</router-link
        >
      </li>
    </ul>
  </div>
</template>

<script>
export default {
  name: "Main"
};
</script>

<style scoped>
h1 {
  font-size: 2em;
  color: white;
}
</style>
