import * as T from 'three'

export function stottCamera(){
  const camera=new T.PerspectiveCamera(49,16/9,1,400)
  camera.position.set(52.4,58,60.1)
  camera.lookAt(-18,14.5,-6)
  camera.updateMatrixWorld()
  return camera
}

// Recover world height from the same forward distance that hides the actors.
// Make the masks once. Day and night have slightly different foliage.
export function surfaces(depth,camera){
  const {width:w,height:h,data:z}=depth.image,mask=new Uint8Array(w*h*4)
  camera.updateMatrixWorld()
  const e=camera.matrixWorld.elements,scale=2*Math.tan(camera.fov*Math.PI/360)/h
  const sat=x=>Math.min(1,Math.max(0,x))
  for(let y=0,i=0;y<h;y++){
    const v=(y+.5-h*.5)*scale
    const vertical=e[5]*v-e[9]
    for(let x=0;x<w;x++,i++){
      const depth=z[i],u=(x+.5-w*.5)*scale
      const elevation=camera.position.y+vertical*depth
      const step=depth*scale
      let cover=0,wet=0,leaf=0
      const east=camera.position.x+depth*(e[0]*u+e[4]*v-e[8])
      const south=camera.position.z+depth*(e[2]*u+e[6]*v-e[10])
      const griswold=south>21?25.18+.269*(south-21.12):19.59+.526*(south-9.78)
      const inPark=east> -32&&east<griswold-5.7&&south> -41&&south<37
      if(elevation<.26){
        // Parallel tire paths stay dark. Leave an uneven strip between them.
        const road=Math.min(Math.abs(south-51.84),.89*Math.abs(east-griswold))
        const verge=sat((road-3.15)*.62)
        const track=sat(1-1.9*Math.abs(Math.abs(road-1.69)-.78))
        cover=.47+.39*verge-.22*track
        wet=.69+.31*(1-verge)
      }else{
        // A flat roof has neighbours at the same world height. Use a
        // one-sided derivative so narrow parapets still catch the light.
        const above=Math.abs((z[i+w]??depth)*(vertical+e[5]*scale)-vertical*depth)
        const below=Math.abs((z[i-w]??depth)*(vertical-e[5]*scale)-vertical*depth)
        const level=sat(1.2-2.45*Math.min(above,below)/(step+.009))
        cover=level*(elevation>13?.95:.54)
        wet=level*.25
        if(inPark&&elevation<1.2)cover=Math.max(cover,.73)
        if(elevation<13&&elevation>2.6&&depth>57&&depth<144){
          // Rough clusters catch powder. Exclude continuous vertical walls.
          const delta=Math.abs((z[i-1]??depth)+(z[i+1]??depth)-2*depth)
                    +Math.abs((z[i-w]??depth)+(z[i+w]??depth)-2*depth)
          leaf=inPark?1:sat((delta-.04)*3)
          cover=Math.max(cover,.43*leaf)
        }
      }
      mask[4*i]=Math.round(255*cover)
      mask[4*i+1]=Math.round(255*wet)
      mask[4*i+2]=Math.round(255*sat((depth-36)/205))
      mask[4*i+3]=Math.round(255*leaf)
    }
  }
  const t=new T.DataTexture(mask,w,h)
  t.magFilter=t.minFilter=T.LinearFilter
  t.needsUpdate=true
  return t
}
