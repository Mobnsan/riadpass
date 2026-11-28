import{n as e}from"./db-BzlH5CDh.js";import{a as t,o as n,t as r}from"./dates-DUNJbHdr.js";import{n as i}from"./tokens-s-OT8-vc.js";function a(e){return{id:e.id,sessionId:e.session_id,isPrimary:e.is_primary,status:e.status,room:e.room,lastName:e.last_name,firstNames:e.first_names,nationality:e.nationality,documentType:e.document_type,documentNumber:e.document_number,arrivalDate:t(e.arrival_date),departureDate:t(e.departure_date),source:e.source,createdAt:e.created_at.toISOString(),groupAdults:e.group_adults??1,groupChildren:e.group_children??0,reference:e.reference_code??``}}var o=e=>e`
  select g.id, g.session_id, g.is_primary, g.status, g.room, g.last_name, g.first_names, g.nationality,
         g.document_type, g.document_number, g.arrival_date, g.departure_date, g.source, g.created_at,
         s.adults as group_adults, s.children_under_18 as group_children, s.reference_code
  from guests g left join checkin_sessions s on s.id = g.session_id`;async function s(e,t,n,r,i,a={}){await e`
    insert into audit_log (property_id, user_id, action, target_type, target_id, detail)
    values (${t.propertyId}, ${t.userId}, ${n}, ${r}, ${i}, ${e.json(a)})`}async function c(t){return e(t.propertyId,async e=>{let[n]=await e`
      select name, city, cover_image, link_expiry_days from properties where id = ${t.propertyId}`,[{to_review:r}]=await e`select count(*)::int as to_review from guests where status = 'to_review'`;return{name:n.name,city:n.city,coverImage:n.cover_image,linkExpiryDays:n.link_expiry_days,toReview:r}})}async function l(t){let r=n();return e(t.propertyId,async e=>{let t=(await e`${o(e)} where g.status = 'to_review' order by g.created_at asc limit 50`).map(a),n=(await e`${o(e)} where g.arrival_date = ${r} and g.status <> 'rejected' order by g.last_name`).map(a),i=(await e`${o(e)} where g.departure_date = ${r} and g.status <> 'rejected' order by g.last_name`).map(a),[{in_house:s}]=await e`
      select count(*)::int as in_house from guests
      where status in ('confirmed', 'declared') and arrival_date <= ${r} and departure_date > ${r}`,[{links_open:c}]=await e`
      select count(*)::int as links_open from checkin_links
      where type = 'personal' and status = 'active' and (expires_at is null or expires_at > now())`;return{today:r,toReview:t,arriving:n,departing:i,inHouse:s,linksOpen:c}})}async function u(t,n){let r=Math.max(1,n.page??1),i=n.status&&n.status!==`all`?n.status:null,s=n.q?.trim()?`%${n.q.trim().replace(/[%_]/g,``)}%`:null;return e(t.propertyId,async e=>{let t=e`
      where (${i}::text is null or g.status = ${i})
        and (${s}::text is null or g.last_name ilike ${s} or g.first_names ilike ${s} or g.document_number ilike ${s} or s.reference_code ilike ${s})`,n=(await e`
      ${o(e)} ${t}
      order by (g.status = 'to_review') desc, g.arrival_date desc, g.created_at desc
      limit ${20} offset ${(r-1)*20}`).map(a),[{total:c}]=await e`
      select count(*)::int as total from guests g left join checkin_sessions s on s.id = g.session_id ${t}`,l=await e`select status, count(*)::int as n from guests group by status`,u=Object.fromEntries(l.map(e=>[e.status,e.n]));return{rows:n,total:c,page:r,pages:Math.max(1,Math.ceil(c/20)),byStatus:u}})}async function d(n,r){return/^[0-9a-f-]{36}$/.test(r)?e(n.propertyId,async e=>{let[i]=await e`${o(e)} where g.id = ${r}`;if(!i)return null;let[c]=await e`
      select g.sex, g.date_of_birth, g.place_of_birth, g.country_of_residence, g.address, g.city, g.occupation, g.purpose,
             g.organisation, g.scanned_fields, g.signature_png, g.sworn_at, g.reject_reason, g.confirmed_at, u.name as confirmed_by_name
      from guests g left join users u on u.id = g.confirmed_by where g.id = ${r}`,l=i.session_id?(await e`${o(e)} where g.session_id = ${i.session_id} and g.id <> ${r} order by g.is_primary desc, g.created_at`).map(a):[];return await s(e,n,`form_viewed`,`guest`,r),{...a(i),sex:c.sex,dateOfBirth:t(c.date_of_birth),placeOfBirth:c.place_of_birth,countryOfResidence:c.country_of_residence,address:c.address,city:c.city,occupation:c.occupation,purpose:c.purpose,organisation:c.organisation,scannedFields:c.scanned_fields,signaturePng:c.signature_png,swornAt:c.sworn_at.toISOString(),rejectReason:c.reject_reason,confirmedAt:c.confirmed_at?.toISOString()??null,confirmedBy:c.confirmed_by_name,group:l}}):null}async function f(t,n,r){return e(t.propertyId,async e=>{let i=await e`
      update guests set status = 'confirmed', room = ${r.trim()}, reject_reason = '', confirmed_by = ${t.userId},
                        confirmed_at = now(), updated_at = now()
      where id = ${n} and status in ('to_review', 'rejected') returning id`;return i.length&&await s(e,t,`form_confirmed`,`guest`,n,{room:r.trim()}),i.length>0})}async function p(t,n,r){return e(t.propertyId,async e=>{let i=await e`
      update guests set status = 'rejected', reject_reason = ${r.trim()}, confirmed_by = null, confirmed_at = null, updated_at = now()
      where id = ${n} and status in ('to_review', 'confirmed') returning id`;return i.length&&await s(e,t,`form_rejected`,`guest`,n,{reason:r.trim()}),i.length>0})}async function m(t,n){return e(t.propertyId,async e=>{let r=await e`
      update guests set status = 'to_review', confirmed_by = null, confirmed_at = null, updated_at = now()
      where id = ${n} and status in ('confirmed', 'rejected') returning id`;return r.length&&await s(e,t,`form_reopened`,`guest`,n),r.length>0})}async function h(t,n,r){return e(t.propertyId,async e=>{let i=await e`
      update guests set
        last_name = ${r.lastName.toUpperCase()}, first_names = ${r.firstNames}, sex = ${r.sex}, date_of_birth = ${r.dateOfBirth},
        place_of_birth = ${r.placeOfBirth}, nationality = ${r.nationality}, country_of_residence = ${r.countryOfResidence},
        address = ${r.address}, city = ${r.city}, document_type = ${r.documentType}, document_number = ${r.documentNumber.toUpperCase()},
        arrival_date = ${r.arrivalDate}, departure_date = ${r.departureDate}, room = ${r.room}, updated_at = now()
      where id = ${n} and status <> 'declared' returning id`;return i.length&&await s(e,t,`form_edited`,`guest`,n),i.length>0})}function g(e){return e.status===`revoked`?`revoked`:e.status===`used`?`used`:e.expires_at&&e.expires_at.getTime()<Date.now()?`expired`:e.type===`public_qr`?`active`:e.opened_at?`opened`:`sent`}function _(e){return{id:e.id,token:e.token,type:e.type,label:e.label,state:g(e),expiresAt:e.expires_at?.toISOString()??null,createdAt:e.created_at.toISOString(),createdBy:e.created_by_name}}async function v(t){return e(t.propertyId,async e=>{let n=(await e`
      select l.*, u.name as created_by_name from checkin_links l left join users u on u.id = l.created_by
      where l.type = 'personal' order by l.created_at desc limit 30`).map(_),[r]=await e`
      select l.*, null as created_by_name from checkin_links l where l.type = 'public_qr' and l.status = 'active'
      order by l.created_at desc limit 1`;r||([r]=await e`
        insert into checkin_links (property_id, token, type, created_by) values (${t.propertyId}, ${i()}, 'public_qr', ${t.userId})
        returning *, null as created_by_name`);let[{qr_scans:a}]=await e`
      select count(*)::int as qr_scans from checkin_sessions where link_id = ${r.id} and submitted_at > now() - interval '7 days'`;return{personal:n,qr:_(r),qrFormsThisWeek:a}})}async function y(t,a,o){return e(t.propertyId,async e=>{let c=i(),l=r(n(),o),[u]=await e`
      insert into checkin_links (property_id, token, type, label, expires_at, created_by)
      values (${t.propertyId}, ${c}, 'personal', ${a.trim()}, (${l}::date + interval '1 day' - interval '1 second') at time zone 'Africa/Casablanca', ${t.userId})
      returning id`;return await s(e,t,`link_created`,`link`,u.id,{label:a.trim()}),{id:u.id,token:c}})}async function b(t,n){return e(t.propertyId,async e=>{let r=await e`update checkin_links set status = 'revoked' where id = ${n} and status = 'active' returning type`;return r.length&&await s(e,t,`link_revoked`,`link`,n),r.length>0})}async function x(t){return e(t.propertyId,async e=>{await e`update checkin_links set status = 'revoked' where type = 'public_qr' and status = 'active'`;let[n]=await e`
      insert into checkin_links (property_id, token, type, created_by) values (${t.propertyId}, ${i()}, 'public_qr', ${t.userId})
      returning id`;await s(e,t,`qr_regenerated`,`link`,n.id)})}async function S(t,n=8){return e(t.propertyId,async e=>(await e`
      select a.action, a.detail, a.created_at, u.name as user_name, a.target_id
      from audit_log a left join users u on u.id = a.user_id
      where a.action in ('form_submitted', 'form_confirmed', 'form_rejected', 'link_created', 'qr_regenerated')
      order by a.created_at desc limit ${n}`).map(e=>({...e,created_at:e.created_at.toISOString()})))}export{l as a,S as c,m as d,b as f,c as i,x as l,y as n,u as o,h as p,d as r,v as s,f as t,p as u};
//# sourceMappingURL=staff-BxkQAuVl.js.map