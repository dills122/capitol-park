// Companions and solo walks. Each path is parameterised by arc length.
const regulars=[
  ['shops',47,1.24,'#bd5030','#243449',1.02,'satchel'],
  ['shops',45.88,1.24,'#ebcd9a','#374659',.957,'long'],
  ['arcade',75,-1.10,'#317472','#a78c68',1.04,'pack'],
  ['arcade',33,-1.10,'#74495b','#2e2934',1.01,'long'],
  ['shops',14,1.24,'#eef0e0','#523221',.99,'cap'],
  ['square',21,1.17,'#f2bb53','#243144',1.03,'pack'],
  ['square',47,1.17,'#576682','#d5b99a',.976,'satchel'],
  ['square',77,1.17,'#983733','#283242',1,'long'],
  ['square',107,1.17,'#60acbf','#333744',1.015,'cap'],
  ['square',125,1.17,'#ba573e','#242731',.96,'long'],
  ['shops',79,1.24,'#364753','#b4a585',1.07,'pack'],
  ['arcade',54,-1.10,'#d66a35','#3e4250',1,'satchel'],
  ['square',2,1.17,'#f2e6ca','#383642',1.04,'pack'],
  ['square',105.68,1.17,'#e1dcc4','#4e4641',.971,'satchel'],
  ['promenade',50,1.19,'#c65138','#2b3345',1.024,'cap'],
  ['promenade',77,1.19,'#ead8a8','#2d394e',1.05,'pack'],
  ['promenade',112,1.19,'#31768b','#d3bc8b',1,'satchel'],
  ['promenade',137,1.19,'#deded5','#323134',1,'long'],
  ['promenade',16,1.19,'#57718a','#553131',1.04,'cap'],
  ['stroll',35,-1.38,'#65a695','#243449',.991,'long'],
  ['stroll',90,-1.38,'#daaa43','#283242',1.03,'pack'],
  ['stroll',92,-1.38,'#885c4e','#433e49',1,'cap'],
  ['stroll',145,-1.38,'#dfdbcc','#344352',1,'satchel']
]

// Additional trips during winter business hours. Keep the original indices
// stable so replay, partners and the audio mix agree with the same seed.
export const regularCount=regulars.length
export const cast=[...regulars,
  ['square',151,1.17,'#265168','#293444',1.03,'pack'],
  ['square',178,1.17,'#d7622f','#283543',.988,'long'],
  ['promenade',159,1.19,'#d9b063','#382f30',1.04,'satchel'],
  ['shops',30,1.24,'#984252','#2d303b',1.0,'pack']
]
