import type {Express} from 'express'
export function retireStudentMessenger(app: Express) {
  // No auth lookup, JSON parsing, database reads, uploads or polling handlers.
  app.use(['/api/user/messages', '/api/user/secure-files', '/api/user/messenger-keys',
    '/api/user/messenger-username', '/api/user/people/lookup', '/api/user/conversations', '/api/user/contacts'],
    (_req, res) => res.status(410).set('Cache-Control','no-store').json({error:'پیام‌رسان دانشجویی از دسترس خارج شده است.'}))
}
