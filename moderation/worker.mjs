import {createRemoteJWKSet,jwtVerify} from 'jose'
import {serve,reply} from './api.mjs'

let keys
export default {
  async fetch(request,env) {
    const {ACCESS_ISSUER:issuer,ACCESS_AUD:audience,ADMIN_EMAIL:email}=env
    const token=request.headers.get('Cf-Access-Jwt-Assertion')
    if(!token || !email || !audience || !/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(issuer) ||
       new URL(request.url).protocol!=='https:') return reply({},403)
    try {
      keys ||= createRemoteJWKSet(new URL('/cdn-cgi/access/certs',issuer))
      const {payload}=await jwtVerify(token,keys,{issuer,audience,algorithms:['RS256'],requiredClaims:['exp','email']})
      if(payload.email.toLowerCase()!==email.trim().toLowerCase()) return reply({},403)
    } catch { return reply({},403) }
    return serve(request,env)
  }
}
