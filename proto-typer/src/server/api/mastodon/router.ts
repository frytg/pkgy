import { Hono } from '@hono/hono'

import createPostPath from './create-post.ts'
import notificationsPath from './notifications.ts'
import timelinePath from './timeline.ts'
import verifyPath from './verify.ts'

export const router = new Hono()

router.get('/timeline', timelinePath)
router.get('/notifications', notificationsPath)
router.get('/verify', verifyPath)
router.post('/create-post', createPostPath)
