import express from 'express'
import fetch from 'node-fetch'
import rateLimit from 'express-rate-limit'
import cors from 'cors'
import NodeCache from 'node-cache'

const app = express()
const cache = new NodeCache({ stdTTL: 60 }) // cache results for 60 seconds by default

app.use(cors())
app.use(express.json())

// Basic rate limiting
const limiter = rateLimit({
  windowMs: 15 * 1000, // 15s window
  max: 60, // limit each IP to 60 requests per windowMs
  standardHeaders: true,
  legacyHeaders: false,
})
app.use(limiter)

// Helper to get userId from username
async function getUserId(username) {
  const cacheKey = `user:${username}`
  const cached = cache.get(cacheKey)
  if (cached) return cached

  const url = 'https://users.roblox.com/v1/usernames/users'
  const body = { usernames: [username] }
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!r.ok) throw new Error('Failed to look up username')
  const data = await r.json()
  if (!data.data || data.data.length === 0) return null
  const id = data.data[0].id
  cache.set(cacheKey, id)
  return id
}

app.get('/friends', async (req, res) => {
  const username = req.query.username
  if (!username) return res.status(400).json({ error: 'username required' })
  try {
    const id = await getUserId(username)
    if (!id) return res.status(404).json({ error: 'user not found' })

    const cacheKey = `friends:${id}`
    const cached = cache.get(cacheKey)
    if (cached) return res.json(cached)

    const api = `https://friends.roblox.com/v1/users/${id}/friends`
    const r = await fetch(api)
    const d = await r.json()
    const names = (d.data || []).map(u => u.username || u.name || (u.displayName ? u.displayName : null)).filter(Boolean)
    cache.set(cacheKey, names)
    return res.json(names)
  } catch (err) {
    return res.status(500).json({ error: String(err) })
  }
})

app.get('/followers', async (req, res) => {
  const username = req.query.username
  if (!username) return res.status(400).json({ error: 'username required' })
  try {
    const id = await getUserId(username)
    if (!id) return res.status(404).json({ error: 'user not found' })

    const cacheKey = `followers:${id}`
    const cached = cache.get(cacheKey)
    if (cached) return res.json(cached)

    const api = `https://friends.roblox.com/v1/users/${id}/followers`
    const r = await fetch(api)
    const d = await r.json()
    const names = (d.data || []).map(u => u.username || u.name).filter(Boolean)
    cache.set(cacheKey, names)
    return res.json(names)
  } catch (err) {
    return res.status(500).json({ error: String(err) })
  }
})

app.get('/followings', async (req, res) => {
  const username = req.query.username
  if (!username) return res.status(400).json({ error: 'username required' })
  try {
    const id = await getUserId(username)
    if (!id) return res.status(404).json({ error: 'user not found' })

    const cacheKey = `followings:${id}`
    const cached = cache.get(cacheKey)
    if (cached) return res.json(cached)

    const api = `https://friends.roblox.com/v1/users/${id}/followings`
    const r = await fetch(api)
    const d = await r.json()
    const names = (d.data || []).map(u => u.username || u.name).filter(Boolean)
    cache.set(cacheKey, names)
    return res.json(names)
  } catch (err) {
    return res.status(500).json({ error: String(err) })
  }
})

app.get('/user', async (req, res) => {
  const username = req.query.username
  if (!username) return res.status(400).json({ error: 'username required' })
  try {
    const id = await getUserId(username)
    if (!id) return res.status(404).json({ error: 'user not found' })
    return res.json({ id })
  } catch (err) {
    return res.status(500).json({ error: String(err) })
  }
})

const PORT = process.env.PORT || 3000
app.listen(PORT, () => console.log(`Proxy listening on port ${PORT}`))
