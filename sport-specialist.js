'use strict';
const p=new URLSearchParams(location.search);
const sport=(p.get('sport')||'فوتبال').slice(0,80);
const images={'فوتبال':'football','والیبال':'volleyball','فوتسال':'futsal','کشتی':'wrestling'};
const $=id=>document.getElementById(id);
document.title=sport+' | SanaDemo';
$('sport-title').textContent=sport;
$('specialist-title').textContent='متخصص '+sport;
const img=$('sport-portrait');
if(images[sport]){img.src='assets/sports/'+images[sport]+'.webp';img.alt='تصویر رشته '+sport;}else img.hidden=true;

try{sessionStorage.removeItem('sana-sport-chat:'+sport);}catch{}
