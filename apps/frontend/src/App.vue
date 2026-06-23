<script setup lang="ts">
import { onMounted, ref } from 'vue'

type Message = {
  id: number
  content: string
  created_at: string
}

const apiBase = 'http://localhost:3000'
const health = ref('checking...')
const messages = ref<Message[]>([])
const newMessage = ref('')

const loadHealth = async () => {
  const resp = await fetch(`${apiBase}/api/health`)
  const data = await resp.json() as { status: string }
  health.value = data.status
}

const loadMessages = async () => {
  const resp = await fetch(`${apiBase}/api/messages`)
  messages.value = await resp.json() as Message[]
}

const submitMessage = async () => {
  const content = newMessage.value.trim()
  if (!content) return

  const resp = await fetch(`${apiBase}/api/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content })
  })

  if (resp.ok) {
    newMessage.value = ''
  }
}

onMounted(async () => {
  await Promise.all([loadHealth(), loadMessages()])

  const ws = new WebSocket('ws://localhost:3000/ws')
  ws.onmessage = (event) => {
    const data = JSON.parse(event.data) as { type: string; payload?: Message }
    if (data.type === 'message.created' && data.payload) {
      messages.value = [data.payload, ...messages.value]
    }
  }
})
</script>

<template>
  <v-app>
    <v-main>
      <v-container class="py-6" max-width="700">
        <v-card>
          <v-card-title>Simple Vue + Vuetify Frontend</v-card-title>
          <v-card-text>
            <p class="mb-4">Backend health: <strong>{{ health }}</strong></p>
            <v-text-field v-model="newMessage" label="Message" variant="outlined" hide-details class="mb-2" />
            <v-btn color="primary" @click="submitMessage">Send Message</v-btn>
            <v-divider class="my-4" />
            <v-list v-if="messages.length" density="compact">
              <v-list-item v-for="item in messages" :key="item.id" :title="item.content" :subtitle="item.created_at" />
            </v-list>
            <p v-else>No messages yet.</p>
          </v-card-text>
        </v-card>
      </v-container>
    </v-main>
  </v-app>
</template>
