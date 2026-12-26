// OSM way geometry only. Exclude accounts, nodes of interest, addresses and raw tags.
import {readFileSync,writeFileSync} from 'node:fs';
import earcut from 'earcut';
const {elements,osm3s}=JSON.parse(readFileSync('Saved/map.json','utf8'));
const nodes=new Map(elements.filter(e=>e.type==='node').map(e=>[e.id,[+((e.lon-34.9488574)*96920).toFixed(2),+((29.5525786-e.lat)*110845).toFixed(2)]]));
const lots=[],roads=[],green=[];
const widths={residential:7.6,secondary:9,secondary_link:7,tertiary:9,service:5.6,footway:1.8,steps:1.6,pedestrian:3};
for (const w of elements){
 if(w.type!=='way'||!w.tags)continue;
 const pts=w.nodes.map(i=>nodes.get(i));
 if(!pts.every(Boolean)||!pts.some(([x,y])=>Math.abs(x)<293&&Math.abs(y-96)<276))continue;
 const t=w.tags;
 if(t.building||t.leisure==='park'||t.amenity==='parking'){
    if(w.nodes[0]!==w.nodes.at(-1))continue;
    pts.pop();
    if(pts.some(([x,y])=>Math.abs(x)>338||Math.abs(y-96)>320))continue;
    (t.building?lots:green).push([w.id,pts,earcut(pts.flat()),t.building||t.leisure||t.amenity]);
 }else if(widths[t.highway]){
    const width=Number.parseFloat(t.width)||widths[t.highway];
    for(let i=1;i<pts.length;i++){
      const p=pts[i-1],q=pts[i];
      if([p,q].every(([x,y])=>Math.abs(x)<340&&Math.abs(y-96)<318))roads.push([width,p,q])
    }
 }
}
console.log(lots.length,roads.length,green.length);
writeFileSync('district.json',JSON.stringify({credit:'© OpenStreetMap contributors | https://www.openstreetmap.org/copyright | ODbL 1.0',lots,roads,green}));
