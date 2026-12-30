// V59 ornaments/deeryard.py build order. The yard frame is (40,-474) at -38°.
// World metres, +Z up. Yaw turns local +X towards +Y, turn is relative head yaw.
// The deer stance offsets the hooves by ±pose metres before applying size.
// z = Nav.ground(x,y) + .112. The supporting triangle in build_13 gives the
// local ground plane groundZ + slopeX * dx + slopeY * dy, including the grass.
const deg=Math.PI/180
export const yardPlaces=[
 {species:'deer',kind:'stag',x:50.46085270,y:-456.12123892,z:-1.25842757,yaw:16*deg,size:1.041,
  turn:32*deg,graze:false,pose:.059,groundZ:-1.26247503,slopeX:-.00281403,slopeY:-.00355760},
 {species:'deer',kind:'doe',x:51.59368309,y:-458.52404880,z:-1.25321798,yaw:96*deg,size:.938,
  turn:-47*deg,graze:false,pose:.109,groundZ:-1.25718754,slopeX:-.00280055,slopeY:-.00350952},
 {species:'deer',kind:'fawn',x:53.16087940,y:-459.05686183,z:-1.25568793,yaw:-4*deg,size:.643,
  turn:6*deg,graze:false,pose:.061,groundZ:-1.25962175,slopeX:-.00241071,slopeY:-.00389936},
 {species:'deer',kind:'doe',x:53.12214794,y:-462.17630471,z:-1.24335116,yaw:113*deg,size:.891,
  turn:-23*deg,graze:true,pose:.107,groundZ:-1.24733205,slopeX:-.00239563,slopeY:-.00392391},
 {species:'deer',kind:'doe',x:46.70742266,y:-455.94377652,z:-1.24818393,yaw:-10*deg,size:.981,
  turn:0,graze:true,pose:.123,groundZ:-1.25224468,slopeX:-.00305176,slopeY:-.00369708},
 {species:'deer',kind:'doe',x:55.57928088,y:-464.44500736,z:-1.24061912,yaw:-190*deg,size:.93,
  turn:-42*deg,graze:false,pose:.063,groundZ:-1.24458625,slopeX:-.00207922,slopeY:-.00361633},
 {species:'deer',kind:'stag',x:53.15277180,y:-473.78636699,z:-1.20275684,yaw:41*deg,size:1.028,
  turn:17*deg,graze:false,pose:.128,groundZ:-1.20676085,slopeX:-.00207401,slopeY:-.00306411},
 {species:'deer',kind:'doe',x:50.49159051,y:-470.37221714,z:-1.20863962,yaw:-35*deg,size:.929,
  turn:0,graze:true,pose:.126,groundZ:-1.20830418,slopeX:-.00213755,slopeY:-.00361099},
 {species:'peacock',spread:true,x:37.15730929,y:-446.89106137,z:-1.24710062,yaw:45*deg,size:1,
  groundZ:-1.25111866,slopeX:-.00366150,slopeY:-.00345982},
 {species:'peacock',x:35.65645515,y:-446.34155355,z:-1.24349268,yaw:25*deg,size:1,
  groundZ:-1.24750419,slopeX:-.00366086,slopeY:-.00341901},
 {species:'peacock',x:35.01083123,y:-444.58207784,z:-1.24696255,yaw:-34*deg,size:1,
  groundZ:-1.25094320,slopeX:-.00418434,slopeY:-.00289553},
 {species:'ostrich',x:58.79635320,y:-480.59659848,z:-1.18950538,yaw:9*deg,size:.984,
  groundZ:-1.19349493,slopeX:-.00129574,slopeY:-.00292448},
 {species:'ostrich',x:60.82011671,y:-478.65113420,z:-1.19878587,yaw:-33*deg,size:.895,
  groundZ:-1.20280499,slopeX:-.00131954,slopeY:-.00363851}
].map(p=>({turn:0,graze:false,pose:0,spread:false,...p}))

// Filter these two static meshes before the visibility and shadow lists are built.
export function isYardAnimal(name){
 return name==='鹿园·梅花鹿'||name==='鹿园·孔雀与鸵鸟'
}
