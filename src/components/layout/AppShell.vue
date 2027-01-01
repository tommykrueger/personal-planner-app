<script setup lang="ts">
import { useNotice } from '../../composables/useNotice'

const { message } = useNotice()
</script>

<template>
  <div class="app-shell">
    <header class="app-header">
      <RouterLink class="brand" :to="{ name: 'dashboard' }" aria-label="Personal Development Planner Startseite">
        Personal Development Planner
      </RouterLink>
      <nav class="app-nav" aria-label="Hauptnavigation">
        <RouterLink :to="{ name: 'dashboard' }">Dashboard</RouterLink>
        <RouterLink :to="{ name: 'today' }">Heute</RouterLink>
        <RouterLink :to="{ name: 'calendar' }">Kalender</RouterLink>
        <RouterLink :to="{ name: 'statistics' }">Statistik</RouterLink>
        <RouterLink :to="{ name: 'plans' }">Pläne</RouterLink>
        <RouterLink :to="{ name: 'settings' }">Einstellungen</RouterLink>
      </nav>
    </header>

    <main class="app-main">
      <slot />
    </main>

    <div class="notice-region" role="status">
      <p v-if="message" class="notice">{{ message }}</p>
    </div>
  </div>
</template>
