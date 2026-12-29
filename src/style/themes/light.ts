export default {
  name: 'Light',
  ui: {
    background: 'white',
    textColor: '#0d0d0d',
    border: 'rgba(0, 0, 0, 0.6)',
    focusBorder: 'rgb(0, 135, 255)',
    thickBorder: 'rgba(0, 0, 0, 0.8)',
    lightBorder: 'rgba(0, 0, 0, 0.2)',
    githubImage: 'github-mark.svg'
  },
  canvas: {
    foreground: '#000000',
    isometryColors: [
      ['#ff0000', '#cc0000'],
      ['#0000ff', '#0000cc']
    ],
    limitSetColors: [['#e00000', '#f08a00'], ['#1440ff', '#00a39a']],
    domainColor: '#7b3fc4',
    axisColors: ['#ff9999', '#66ff66', '#9999ff']
  }
}
