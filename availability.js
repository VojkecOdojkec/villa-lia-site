// Merge Airbnb/Booking iCal feeds (optional) and return booked dates as YYYY-MM-DD array.
export default async (req, context) => {
  const ICS_URLS = (process.env.ICS_URLS || '').split(',').map(s => s.trim()).filter(Boolean);
  let blocked = new Set();
  async function parseIcs(url){
    const res = await fetch(url);
    const txt = await res.text();
    const lines = txt.split(/\r?\n/);
    let start=null, end=null;
    function pushDates(s,e){
      // expand dates from s (inclusive) to e (exclusive)
      const d1 = new Date(s.getFullYear(), s.getMonth(), s.getDate());
      const d2 = new Date(e.getFullYear(), e.getMonth(), e.getDate());
      for(let d=new Date(d1); d<d2; d.setDate(d.getDate()+1)){
        const y = d.getFullYear(); const m = String(d.getMonth()+1).padStart(2,'0'); const da = String(d.getDate()).padStart(2,'0');
        blocked.add(`${y}-${m}-${da}`);
      }
    }
    const getDate = (val)=>{
      // supports YYYYMMDD or YYYYMMDDTHHmmssZ
      if(/^\d{8}$/.test(val)){
        const y = +val.slice(0,4), m = +val.slice(4,6)-1, d = +val.slice(6,8);
        return new Date(Date.UTC(y,m,d));
      }
      if(/^\d{8}T\d{6}Z$/.test(val)){
        const y = +val.slice(0,4), m = +val.slice(4,6)-1, d = +val.slice(6,8);
        return new Date(Date.UTC(y,m,d));
      }
      return null;
    };
    for(const line of lines){
      if(line.startsWith('DTSTART')){
        const val = line.split(':').pop().trim();
        start = getDate(val);
      } else if(line.startsWith('DTEND')){
        const val = line.split(':').pop().trim();
        end = getDate(val);
      } else if(line.startsWith('END:VEVENT')){
        if(start && end){ pushDates(start, end); }
        start = end = null;
      }
    }
  }

  try{
    if(ICS_URLS.length){
      await Promise.all(ICS_URLS.map(parseIcs));
    } else {
      // fallback to static
      const fs = await import('node:fs/promises');
      const path = new URL('../../data/blocked.json', import.meta.url);
      const raw = await fs.readFile(path, 'utf-8');
      const json = JSON.parse(raw);
      for(const d of (json.blockedDates||[])){ blocked.add(d); }
    }
  }catch(e){
    // ignore and return what we have
  }

  return new Response(JSON.stringify({ blockedDates: Array.from(blocked).sort() }), {
    headers: { 'content-type': 'application/json' }
  });
};
