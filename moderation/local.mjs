// Local simulator only. Never imported by the production Worker.
import {serve,reply} from './api.mjs'
export default {
  fetch(request,env) {
    if(new URL(request.url).origin!=='http://127.0.0.1:8796') return reply({},403)
    return serve(request,env)
  }
}
