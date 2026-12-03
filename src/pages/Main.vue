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
        <b-button expanded type="is-dark is-medium">
          <router-link :to="{ name: 'item', params: { id: item.id } }">{{
            item.name
          }}</router-link>
        </b-button>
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
