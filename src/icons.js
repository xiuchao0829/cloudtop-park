// Little hand-drawn enamel charms. Keep silhouettes legible at 32px.
const outline='#935c71', ivory='#fff9e9', pink='#ff8ca9', coral='#ef557e', lemon='#ffca56',
      blue='#7ed3f4', violet='#bda1fb', white='#fff', none='none'

const p=(d,fill=none,width=2.2,stroke=outline)=>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`
const circle=(x,y,r,fill,width=0,stroke=outline)=>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke-width="${width}" stroke="${stroke}"/>`
const sparkle=(x,y,s)=>`<path fill="#ffb24a" stroke="none" transform="translate(${x} ${y}) scale(${s})" d="M0-6Q.6-.7 5 0Q.6.7 0 6Q-.6.7-5 0Q-.6-.7 0-6"/>`
const heart=(x,y,s,fill)=>`<path transform="translate(${x} ${y}) scale(${s})" d="M0 5C-1 4-7 0-5-3Q-3-6 0-3Q3-6 5-3C7 0 1 4 0 5" fill="${fill}" stroke="none"/>`

function wheel(){
  let a=circle(24,21.8,15.8,'#ffe6ed',2.3)
  a+=circle(24,21.8,12.55,ivory,1.55,'#ff92ab')
  const gondolas=[]
  for(let i=0;i<8;i++){
    const t=i*Math.PI/4
    const x=(24+15.8*Math.sin(t)).toFixed(2),y=(21.8-15.8*Math.cos(t)).toFixed(2)
    a+=p(`M24 21.8L${x} ${y}`,none,1.9,'#bd7890')
    gondolas.push(`<g transform="translate(${x} ${y})">`+
      p('M-4 .5A4 4 0 0 1 4 .5V2Q4 4 1 4H-1Q-4 4-4 2Z',[pink,blue,lemon,violet][i%4],1.8)+
      p('M-1.6 0H1.6',none,2,white)+'</g>')
  }
  return a+gondolas.join('')+
    p('M12 43L23 20H25L36 43H31L24 27L17 43Z',pink)+
    p('M9 44H39',none,3)+circle(24,21.8,5.3,lemon,2)+circle(23,20.8,2,ivory)
}

function carousel(){
  return p('M24 4V36',none,4.8)+p('M24 4V36',none,2,lemon)+
    p('M24 3Q30 1 33 6L24 8Z',coral,1.8)+
    p('M6 17Q17 15 24 7Q31 15 42 17V20Q38 25 33 20Q29 25 24 20Q19 25 15 20Q10 25 6 20Z',pink)+
    p('M24 8L16 17H10ZM24 8L20 17H28ZM24 8L32 17H38Z',ivory,0)+
    p('M7 17.5H41',none,1.8)+
    p('M12 28Q6 24 6 34L13 31',lemon,1.9)+
    p('M12 37L15 32Q10 28 16 27L24 28Q25 23 30 23L31 20L34 24L38 28Q38 32 34 31L31 30L30 32L34 36L31 38L26 34L19 34L15 38Z',ivory,2.1)+
    p('M24 27Q24 22 30 22L28 26L26 30Z',lemon,1.45)+
    p('M18 27Q19 34 24 30L24 27Z',coral,1.25)+circle(32,26.3,1.1,outline)+
    p('M10 38H38L41 43H7Z',blue)+p('M15 40.5H32',none,1.5,white)
}

function coaster(){
  const path='M4 38C16 38 38 33 42 20C46 1 22 3 23 18C24 29 32 33 44 36'
  return p('M10 41V36M17 42V36M31 41V29M39 41V34',none,2.1)+
    p(path,none,6.5)+p(path,none,3,blue)+
    p('M32 9Q37 8 39 12',none,1.4,white)+
    p('M6 43H42',none,2.8)+sparkle(12,8,1)+
    `<g transform="translate(16 27) rotate(-17)">`+
    p('M-11-4V-10H-6L-3-4M-1-4V-11H4L7-4',lemon,2)+
    p('M-12-5H7Q13-5 13 1L11 4H-10Z',pink)+
    p('M-11 1H12L11 4H-10Z',coral,0)+
    p('M-7-2H-1',none,1.7,white)+
    circle(-6,5,3,ivory,2)+circle(7,5,3,ivory,2)+'</g>'
}

function cups(){
  return p('M17 12C10 9 21 7 16 3M25 11C21 8 29 7 26 4',none,2.6,'#d797af')+
    sparkle(7,8,.76)+sparkle(37,9,.95)+
    p('M3 36Q24 31 44 36Q41 44 23 44Q6 44 3 36Z',blue)+
    p('M7 37Q23 40 39 37',none,1.5,white)+
    p('M34 20C47 12 49 32 31 32',none,6.6)+p('M34 20C47 12 49 32 31 32',none,3,pink)+
    p('M5 18Q6 38 21 38Q36 38 37 18Z',pink)+
    p('M6 20Q10 30 15 24Q20 31 26 24Q32 29 36 20Z',ivory,0)+
    p('M5 18C5 12 37 12 37 18C37 24 5 24 5 18Z',lemon)+
    p('M10 18Q15 16 23 17',none,1.6,white)+heart(21,31,.93,ivory)
}

function chairs(){
  return p('M21 19L19 39H29L27 19Z',blue)+p('M24 21V36',none,1.7,ivory)+
    p('M14 43Q14 38 24 38Q34 38 34 43Z',pink)+
    p('M13 17L4 32M16 17L12 34M35 17L44 32M32 17L36 34',none,1.8)+
    p('M3 30L14 34L12 38Q11 41 5 38Q1 36 3 30Z',coral,2)+
    p('M45 30L34 34L36 38Q38 40 43 38Q47 36 45 30Z',violet,2)+
    p('M15 18L9 24M28 18L31 25',none,1.7)+
    p('M7 23L14 25L13 29L6 27ZM29 25L36 23L37 27L30 29Z',lemon,1.8)+
    p('M24 3V9',none,2.8)+
    p('M7 15Q21 11 24 6Q27 11 41 15V18Q36 22 32 18Q28 22 24 18Q20 22 16 18Q12 22 7 18Z',lemon)+
    p('M24 7L15 15H9ZM24 7L20 15H28ZM24 7L33 15H39Z',pink,0)+
    p('M8 15H40',none,1.8)+circle(24,4,2.4,coral,1.6)
}

function ship(){
  return p('M23 9L11 42M25 9L38 42',none,5.2)+
    p('M23 9L11 42M25 9L38 42',none,1.7,lemon)+
    p('M5 43H42',none,2.7)+
    p('M26 7L17 30M26 7L41 20',none,2.1)+
    p('M17 30Q16 23 10 22Q15 11 7 12Q4 12 4 17L8 17Q2 31 13 34Z',ivory,2)+
    p('M5 15L1.8 18H6Z',lemon,1.4)+circle(7.5,14.9,1,outline)+
    p('M15 24L20 23L21 27L25 26L24 22L29 21L30 24L34 22L33 18L38 17L41 23L18 31Z',blue,1.8)+
    p('M9 27Q25 31 43 16Q44 32 25 36Q13 38 9 27Z',pink)+
    p('M15 31Q30 34 40 22',none,2.2,ivory)+
    circle(24,7.8,5.1,lemon,2.1)+circle(24,7.8,1.9,ivory)
}

function tower(){
  return p('M19 16L17 41H31L29 16Z',pink)+
    p('M24 17V40',none,4,ivory)+
    p('M15 39H33L36 44H12Z',violet)+
    p('M7 27H41V31Q41 33 38 33H10Q7 33 7 31Z',lemon)+
    p('M10 27V23Q10 21 13 21H15Q18 21 18 23V27ZM30 27V23Q30 21 33 21H35Q38 21 38 23V27Z',blue,1.9)+
    p('M5 17V24M43 19V24',none,2,'#b788d0')+
    p('M22 4Q24 0 26 4L29 9L36 10Q38 11 36 13L31 17L32 23Q32 26 29 24L24 21L19 24Q16 26 16 23L17 17L12 13Q10 10 13 10L19 9Z',lemon,2)+
    circle(20.5,13.5,1.25,outline)+circle(27.5,13.5,1.25,outline)+
    p('M22.5 16Q24 18 25.5 16',none,1.7)+circle(17.8,15.5,1.4,pink)+circle(30.2,15.5,1.4,pink)
}

function lake(){
  return p('M3 36C3 26 46 27 45 36C45 46 4 46 3 36Z',blue)+
    p('M9 37L15 38M33 37L40 35M23 41H29',none,1.7,white)+
    p('M9 12C8 4 19 2 23 10Q26 15 21 23Q31 27 41 17Q43 33 29 36Q14 39 12 29C10 23 19 15 15 13Q12 16 9 12Z',ivory,2.3)+
    p('M8 10L3 15Q6 17 12 14Z',lemon,1.9)+circle(13,9.4,1.4,outline)+
    circle(15.7,12.6,1.7,pink)+
    p('M20 29Q21 23 29 25Q33 25 36 23Q31 35 21 32','#ffdfeb',1.7,'#cd869b')+
    p('M24 29Q27 30 31 27',none,1.55,white)+
    sparkle(35,9,1.1)+sparkle(6,23,.7)
}

function castle(){
  return p('M24 14V3L34 5L24 9',coral,2)+
    p('M15 23V18L24 8L33 18V24Z',pink)+
    p('M16 18H32V41H16Z',ivory)+
    p('M18 25L24 20L30 25V42H18Z',pink,1.8)+
    p('M5 23H16V42H5ZM32 23H43V42H32Z',ivory)+
    p('M3 24L10 10L18 24ZM30 24L38 10L45 24Z',violet)+
    p('M10 16L8 21M38 16L36 21',none,1.5,white)+
    p('M3 42H45',none,3)+
    p('M19 42V36C19 29 29 29 29 36V42Z',blue,2)+
    p('M10.5 29V33M37.5 29V33',none,3)+
    circle(24,25,2.55,lemon,1.5)+circle(10,10,1.6,lemon,1.2)+circle(38,10,1.6,lemon,1.2)
}

const illustrations={wheel,carousel,coaster,cups,chairs,ship,tower,lake,castle}
export function rideIcon(id) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="32" height="32" fill="none" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${illustrations[id]()}</svg>`
}
