<script setup lang="ts">
import { ref, onMounted, watch, computed } from 'vue'
import { useRoute, RouterLink } from 'vue-router'
import { useHead } from '@unhead/vue'
import { useAnalytics } from '@/composables/useAnalytics'
import ReadingCTA from '@/components/readings/ReadingCTA.vue'
import { formatBlogDate, getSnapshotPost, getSnapshotPosts } from '@/lib/blog-snapshot'
import { clampDescription, withSiteName } from '@/lib/meta-description'
import { relatedPostsFor } from '@/lib/related-posts'
import type { BlogPost } from '@/types'

const { trackBlogRead } = useAnalytics()
const route = useRoute()
// First render (prerender + hydration) uses the build-time snapshot when the post is in
// it; the API refresh in onMounted keeps it current and covers posts published later.
const snapshotPost = getSnapshotPost(route.params.slug as string)
const post = ref<BlogPost | null>(snapshotPost)
const loading = ref(!snapshotPost)
const error = ref<string | null>(null)
// The API answered 404: no published post has this slug
const POST_NOT_FOUND = 'Post not found'

const headData = computed(() => {
  if (!post.value) {
    return {
      title: 'Blog Post | Wu Xing Zodiac',
      meta: [
        { name: 'description', content: 'Read this article on Wu Xing Zodiac blog.' },
        // Netlify answers every /blog/<slug> with 200 (a post published after the build
        // still has to load), so a missing post tells search engines not to index it here
        ...(error.value === POST_NOT_FOUND ? [{ name: 'robots', content: 'noindex' }] : []),
      ],
    }
  }

  const title = withSiteName(post.value.title)
  const description = clampDescription(post.value.excerpt)
  const url = `https://wuxingzodiac.me/blog/${post.value.slug}`
  // Same share image as the home page (posts have no cover images today)
  const image = post.value.coverImage || 'https://wuxingzodiac.me/og/home.png'

  return {
    title,
    meta: [
      { name: 'description', content: description },
      { property: 'og:title', content: title },
      { property: 'og:description', content: description },
      { property: 'og:url', content: url },
      { property: 'og:type', content: 'article' },
      { property: 'og:site_name', content: 'Wu Xing Zodiac' },
      { property: 'og:image', content: image },
      { property: 'article:published_time', content: post.value.publishedAt },
      { name: 'twitter:card', content: 'summary_large_image' },
      { name: 'twitter:title', content: title },
      { name: 'twitter:description', content: description },
      { name: 'twitter:image', content: image },
    ],
    link: [
      { rel: 'canonical', href: url },
    ],
    script: [
      {
        type: 'application/ld+json',
        innerHTML: JSON.stringify({
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: post.value.title,
          description,
          url,
          mainEntityOfPage: url,
          image,
          datePublished: post.value.publishedAt,
          // The byline is the site itself ("Wu Xing Zodiac"), so an Organization, not a Person
          author: { '@type': 'Organization', name: post.value.authorName, url: 'https://wuxingzodiac.me' },
          publisher: { '@type': 'Organization', name: 'Wu Xing Zodiac', url: 'https://wuxingzodiac.me' },
        }),
      },
    ],
  }
})

useHead(headData)

/**
 * Load the post from the API. `quiet` = refresh the snapshot already on screen: no
 * spinner, and only a 404 (post unpublished since the build) replaces it.
 */
async function fetchPost(quiet = false) {
  if (!quiet) loading.value = true
  error.value = null

  const slug = route.params.slug as string
  // The reader opened another post (Related guides) before this answer came back:
  // that post's own fetch owns the screen now, so this one changes nothing
  const isStale = () => route.params.slug !== slug

  try {
    const response = await fetch(`/api/blog/posts?slug=${encodeURIComponent(slug)}`)

    if (!response.ok) {
      if (response.status === 404) {
        if (!isStale()) post.value = null
        throw new Error(POST_NOT_FOUND)
      }
      throw new Error('Failed to fetch post')
    }

    const freshPost: BlogPost = await response.json()
    if (!isStale()) post.value = freshPost
  } catch (err) {
    if (!isStale() && (!quiet || !post.value)) {
      error.value = err instanceof Error ? err.message : 'An error occurred'
    }
  } finally {
    if (!isStale()) loading.value = false
  }
}

// Another post opened from this page (Related guides) reuses this page: show that post
// from the snapshot right away, then refresh it like on a first visit
watch(
  () => route.params.slug,
  (newSlug, oldSlug) => {
    if (typeof newSlug !== 'string' || newSlug === oldSlug) return
    const nextSnapshotPost = getSnapshotPost(newSlug)
    post.value = nextSnapshotPost
    loading.value = !nextSnapshotPost
    error.value = null
    fetchPost(Boolean(nextSnapshotPost))
  },
)

// Track one blog read per post shown (the quiet refresh doesn't count it twice)
let trackedSlug: string | null = null
function trackRead(shownPost: BlogPost | null) {
  if (shownPost && shownPost.slug !== trackedSlug) {
    trackedSlug = shownPost.slug
    trackBlogRead(shownPost.slug, shownPost.title)
  }
}
watch(post, trackRead)

const formatDate = formatBlogDate

// "Related guides" under the post, from the build-time post list, so the links are in
// the prerendered HTML too and every post is linked from other posts (not only /blog)
const relatedPosts = computed(() => (post.value ? relatedPostsFor(post.value, getSnapshotPosts()) : []))

onMounted(() => {
  trackRead(post.value)
  fetchPost(Boolean(snapshotPost))
})
</script>

<template>
  <div class="min-h-screen py-12 px-4">
    <div class="max-w-4xl mx-auto">
      <!-- Back Link -->
      <RouterLink
        to="/blog"
        class="inline-flex items-center gap-2 text-ash-400 hover:text-ash-200 mb-8 transition-colors"
      >
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
        </svg>
        Back to Blog
      </RouterLink>

      <!-- Loading State -->
      <div
        v-if="loading"
        class="text-center py-20"
      >
        <div class="inline-block w-12 h-12 border-4 border-[var(--el-500)] border-t-transparent rounded-full animate-spin"></div>
        <p class="mt-4 text-ash-400">Loading post...</p>
      </div>

      <!-- Not found (no such slug in the database): a real page, not a retry loop -->
      <div
        v-else-if="error === POST_NOT_FOUND"
        class="glass rounded-xl p-8 text-center max-w-md mx-auto"
      >
        <h1 class="text-2xl font-display font-bold text-ash-200 mb-2">Post Not Found</h1>
        <p class="text-ash-400 mb-6">This guide doesn't exist or has moved.</p>
        <RouterLink to="/blog" class="btn-element inline-block">
          Browse all guides
        </RouterLink>
      </div>

      <!-- Error State (network or server error: worth another try) -->
      <div
        v-else-if="error"
        class="text-center py-20"
      >
        <p class="text-red-400 text-lg mb-4">{{ error }}</p>
        <button
          @click="fetchPost()"
          class="glass rounded-lg px-6 py-2 text-ash-200 hover:text-ash-100 transition-colors"
        >
          Try Again
        </button>
      </div>

      <!-- Post Content -->
      <article v-else-if="post">
        <div class="glass rounded-xl p-6 md:p-10">
          <!-- Cover Image -->
          <div
            v-if="post.coverImage"
            class="w-full h-64 md:h-96 mb-8 rounded-lg overflow-hidden"
          >
            <img
              :src="post.coverImage"
              :alt="post.title"
              class="w-full h-full object-cover"
            />
          </div>

          <!-- Post Header -->
          <header class="mb-8">
            <!-- One size down below 360px: at 36px a long word ("Compatibility:") is wider
                 than the card on 320px phones and the gradient text gets cut off -->
            <h1 class="text-4xl max-[359px]:text-3xl md:text-5xl font-display font-bold multi-element-text mb-4">
              {{ post.title }}
            </h1>

            <div class="flex flex-wrap items-center gap-4 text-sm text-ash-400 mb-4">
              <span>By {{ post.authorName }}</span>
              <span class="hidden sm:inline">&#183;</span>
              <span>{{ formatDate(post.publishedAt) }}</span>
              <span class="hidden sm:inline">&#183;</span>
              <span>{{ post.readTime }} min read</span>
            </div>

            <div class="flex flex-wrap gap-2">
              <span
                v-for="tag in post.tags"
                :key="tag"
                class="px-3 py-1 bg-ash-700/50 text-ash-300 rounded-full text-sm"
              >
                {{ tag }}
              </span>
            </div>
          </header>

          <!-- Post Content -->
          <div
            class="prose-zodiac max-w-none"
            v-html="post.content"
          ></div>
        </div>

        <!-- Personal reading, end of every post -->
        <div class="mt-8">
          <ReadingCTA placement="blog_post_end" />
        </div>

        <!-- Related guides: 3 hand-picked posts on the same topic -->
        <section
          v-if="relatedPosts.length"
          class="glass rounded-xl p-6 md:p-8 mt-8"
          aria-labelledby="related-guides-heading"
        >
          <h2
            id="related-guides-heading"
            class="text-xl font-display font-bold text-ash-100 mb-4"
          >
            Related guides
          </h2>
          <ul class="space-y-3">
            <li
              v-for="related in relatedPosts"
              :key="related.slug"
            >
              <RouterLink
                :to="`/blog/${related.slug}`"
                class="text-ash-200 underline underline-offset-2 hover:text-ash-100 transition-colors"
              >
                {{ related.title }}
              </RouterLink>
            </li>
          </ul>
        </section>
      </article>
    </div>
  </div>
</template>
