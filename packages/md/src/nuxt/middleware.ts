// @affordances/md/nuxt/middleware: the server middleware md's nuxt module adds, after the app's own, never imported by
// an app. it answers a page's markdown at the page's own url and leaves every other request to the app
import { mdMiddleware } from './server.ts'

export default mdMiddleware()
