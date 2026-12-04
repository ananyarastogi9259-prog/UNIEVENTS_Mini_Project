import { api, queryString } from '../../shared/services/api.js'
export const organizerApi={
  analytics:(params={})=>api.get('/organizer/analytics',{params:queryString(params)}),
  clubs:()=>api.get('/organizer/clubs'),
  createClub:(body)=>api.post('/organizer/clubs',body),
  joinClub:(id)=>api.post(`/organizer/clubs/${id}/join`),
  members:(id)=>api.get(`/organizer/clubs/${id}/members`),
  reviewMember:(clubId,memberId,approved)=>api.patch(`/organizer/clubs/${clubId}/members/${memberId}`,null,{params:{approved}}),
  events:(params={})=>api.get('/organizer/events',{params:queryString(params)}),
  event:(id)=>api.get(`/organizer/events/${id}`),
  createEvent:(body)=>api.post('/organizer/events',body),
  updateEvent:(id,body)=>api.put(`/organizer/events/${id}`,body),
  registrations:(id,params={})=>api.get(`/organizer/events/${id}/registrations`,{params:queryString(params)}),
  attendance:(id,body)=>api.post(`/organizer/events/${id}/attendance`,body),
  feedback:(id,params={})=>api.get(`/organizer/events/${id}/feedback`,{params:queryString(params)}),
  categories:()=>api.get('/categories'),
}
