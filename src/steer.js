import {v3,mat4,sin,cos} from './kit.js'
// Shared wheel axis, inclined 27.5 degrees. The hands and wheel use the
// same motion about the steering column, even at full lock.
const axis=v3(0,cos(.48),-sin(.48)),rotation=mat4()
export function wheelRotation(st){
 return rotation.makeRotationAxis(axis,.859*Math.tanh(st*4.21))
}
export function wheelMatrix(out,root,at,steer){
 const m=wheelRotation(steer),e=m.elements
 const [x,y,z]=at
 m.setPosition(x-e[0]*x-e[4]*y-e[8]*z,y-e[1]*x-e[5]*y-e[9]*z,z-e[2]*x-e[6]*y-e[10]*z)
 out.multiplyMatrices(root,m)
}
const q=v3()
export function grasp(m,side,steer,scale){
 const [x,y,z]=m.dash,bus=m.type==='bus'
 q.set(side*(bus?.185:.158),-.074*scale,.056*scale).applyMatrix4(wheelRotation(steer))
 return [(x+q.x)/scale,(y+q.y)/scale,(z+q.z)/scale]
}
