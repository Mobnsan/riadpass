import{n as e,t}from"./db-BzlH5CDh.js";import{r as n,t as r}from"./tokens-s-OT8-vc.js";async function i(t){return e(t,async e=>{let[n]=await e`select id, name, address, city, phone, cover_image, languages from properties where id = ${t}`;return{id:n.id,name:n.name,address:n.address,city:n.city,phone:n.phone,coverImage:n.cover_image,languages:n.languages}})}async function a(n,r={}){if(!/^[A-Za-z0-9_-]{16,64}$/.test(n))return{kind:`not_found`};let[a]=await t(e=>e`select * from resolve_checkin_token(${n})`);if(!a)return{kind:`not_found`};let o=await i(a.property_id);if(a.link_status===`revoked`)return{kind:`revoked`,property:o};if(a.link_status===`used`){let[t]=await e(a.property_id,e=>e`
        select l.used_at, s.reference_code
        from checkin_links l left join checkin_sessions s on s.link_id = l.id
        where l.id = ${a.link_id}
        order by s.submitted_at desc limit 1`);return{kind:`used`,property:o,usedAt:t.used_at.toISOString(),reference:t.reference_code}}return a.expires_at&&a.expires_at.getTime()<Date.now()?{kind:`expired`,property:o,expiredAt:a.expires_at.toISOString()}:(r.markOpened&&a.link_type===`personal`&&await e(a.property_id,e=>e`update checkin_links set opened_at = now() where id = ${a.link_id} and opened_at is null`),{kind:`ok`,linkId:a.link_id,linkType:a.link_type,property:o})}async function o(t,i,o){let s=await a(t);if(s.kind!==`ok`)return{ok:!1,error:s.kind};let{property:c,linkId:l,linkType:u}=s;return e(c.id,async e=>{if(u===`public_qr`&&!o.viaReception){let[{count:t,limit:n}]=await e`
        select
          (select count(*)::int from checkin_sessions where link_id = ${l} and submitted_at > now() - interval '1 hour') as count,
          (select qr_hourly_limit from properties where id = ${c.id}) as limit`;if(t>=n)return{ok:!1,error:`rate_limited`}}if(u===`personal`&&(await e`update checkin_links set status = 'used', used_at = now() where id = ${l} and status = 'active' returning id`).length===0)return{ok:!1,error:`used`};let t=``,a=``;for(let s=0;s<5&&!a;s++)t=n(c.name),a=(await e`
        insert into checkin_sessions (property_id, link_id, reference_code, language, adults, children_under_18, arrival_date, departure_date, ip_hash)
        values (${c.id}, ${l}, ${t}, ${i.language}, ${i.adults.length}, ${i.childrenUnder18},
                ${i.arrivalDate}, ${i.departureDate}, ${r(o.ip,c.id)})
        on conflict (property_id, reference_code) do nothing
        returning id`)[0]?.id??``;if(!a)throw Error(`Could not allocate a reference code`);let s=o.viaReception?`reception`:u===`public_qr`?`qr`:`link`;for(let[t,n]of i.adults.entries())await e`
        insert into guests (
          property_id, session_id, is_primary, last_name, first_names, sex, date_of_birth, place_of_birth,
          nationality, country_of_residence, address, city, document_type, document_number,
          arrival_date, departure_date, occupation, purpose, organisation, scanned_fields, signature_png, source
        ) values (
          ${c.id}, ${a}, ${t===0}, ${n.lastName.toUpperCase()}, ${n.firstNames}, ${n.sex},
          ${n.dateOfBirth}, ${n.placeOfBirth}, ${n.nationality}, ${n.countryOfResidence}, ${n.address},
          ${n.city}, ${n.documentType}, ${n.documentNumber}, ${i.arrivalDate}, ${i.departureDate},
          ${n.occupation}, ${i.purpose}, ${i.organisation}, ${n.scannedFields}, ${n.signaturePng}, ${s}
        )`;let d=i.adults[0];return await e`
      insert into audit_log (property_id, action, target_type, target_id, detail)
      values (${c.id}, 'form_submitted', 'session', ${a},
              ${e.json({reference:t,adults:i.adults.length,source:s,name:`${d.firstNames} ${d.lastName}`})})`,{ok:!0,reference:t}})}export{o as n,a as t};
//# sourceMappingURL=checkin-Bztyy68w.js.map