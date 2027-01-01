<script setup lang="ts">
import { Button } from '@/components/ui/button'
import { language, t } from '@/lib/i18n'
</script>

<template>
  <footer class="flex items-center gap-4 text-sm text-muted-foreground">
    <nav class="flex gap-4" :aria-label="t.legal">
      <a class="underline-offset-4 hover:underline" href="https://marcelwagner.dev/legal-disclosure" target="_blank" rel="noopener">{{ t.imprint }}</a>
      <a class="underline-offset-4 hover:underline" href="https://marcelwagner.dev/privacy-policy" target="_blank" rel="noopener">{{ t.privacy }}</a>
    </nav>
    <Button
      variant="link" class="h-auto p-0 font-normal text-muted-foreground"
      :lang="language === 'de' ? 'en' : 'de'" @click="language = language === 'de' ? 'en' : 'de'"
    >
      {{ language === 'de' ? 'English' : 'Deutsch' }}
    </Button>
  </footer>
</template>
