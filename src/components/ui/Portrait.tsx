import type { Species } from '../../game/creatures/registry'

const artwork = {
  human: (
    <>
      <path fill="#312939" d="M57 91Q40 35 96 32Q147 21 148 82L141 123H60Z" />
      <circle cx="81" cy="35" r="21" fill="#392c36" />
      <path fill="#dc8f64" d="M67 78L92 51L134 69L139 106L118 135V154H84V127L66 101L55 97L54 80Z" />
      <path fill="#a6503c" d="M87 126L118 135V147L82 138ZM118 81L125 100L116 104Z" />
      <path
        fill="#302633"
        d="M60 49L110 38L147 77L108 62L77 91L78 73L65 86ZM86 82L105 84L99 89H86ZM125 82L136 80L134 88H125ZM105 112L123 110L116 115Z"
      />
      <path fill="#247471" d="M19 200L35 156L81 132L131 137L165 158L188 200Z" />
      <path fill="#c05633" d="M63 120L120 140L140 128L131 155L97 171L55 140Z" />
      <path fill="#ffc679" d="M78 146L100 157L132 146L99 164ZM42 153L57 146L67 196H51Z" />
    </>
  ),
  rabbit: (
    <>
      <path
        fill="#c17943"
        d="M69 103Q1 -37 62 26L98 84L130 24Q184 -28 129 102L153 135L135 163L163 200H36L66 162L47 136Z"
      />
      <path fill="#86453a" d="M77 89Q24 -27 86 82ZM113 84Q169 -28 121 93Z" />
      <path fill="#e3a466" d="M50 132L83 77L122 81L151 134L100 151Z" />
      <path fill="#fff1ce" d="M53 136L81 137L100 114L119 137L148 136L119 159L133 196H68L82 160Z" />
      <path
        fill="#382936"
        d="M64 114L79 109L84 124L73 129L65 124ZM136 114L121 109L116 124L127 129L135 124ZM91 136H109L100 144Z"
      />
      <path stroke="#fff" strokeWidth="5" d="M73 116h4M123 116h4" />
    </>
  ),
  wolf: (
    <>
      <path
        fill="#62748a"
        d="M26 28L76 58L126 58L175 28L160 96L188 134L157 130L170 157L137 146L160 197H40L65 147L30 157L43 130L12 134L40 92Z"
      />
      <path
        fill="#26354a"
        d="M37 48L68 72L46 85ZM163 48L132 72L154 85ZM54 83L100 50L146 83L111 111L100 148L89 111Z"
      />
      <path
        fill="#ffe8bf"
        d="M34 98L81 121L100 104L119 121L166 98L133 138L146 134L100 187L54 134L67 138Z"
      />
      <path
        fill="#141d2c"
        d="M52 95L91 109L73 115ZM148 95L109 109L127 115ZM81 136L100 130L119 136L100 154Z"
      />
      <path fill="#ffb944" d="M62 102L85 109L73 111ZM138 102L115 109L127 111Z" />
    </>
  ),
  eagle: (
    <>
      <path fill="#854731" d="M7 197L32 134L83 75L136 134L178 197Z" />
      <path
        fill="#eddbc1"
        d="M30 135L55 61L98 37L136 50L153 83L136 104L146 144L124 130L121 166L101 143L77 172L76 133L43 155L53 126Z"
      />
      <path fill="#fff9de" d="M45 93L64 55L105 35L143 57L152 78L102 74L73 103L82 80Z" />
      <path fill="#322d37" d="M97 73L150 81L121 94L110 91Z" />
      <circle cx="121" cy="84" r="6" fill="#ffc348" />
      <circle cx="123" cy="83" r="3" />
      <path fill="#f2a332" d="M107 112L144 82Q190 88 170 128L158 111Z" />
      <path fill="#ad5626" d="M107 112L158 104L171 119L155 112L137 121Z" />
    </>
  ),
}
export function Portrait({ id }: { id: Species }) {
  return (
    <svg viewBox="0 0 200 200" role="img" aria-label={id + ' portrait'}>
      <circle cx="100" cy="100" r="99" fill="#193f40" />
      <circle cx="100" cy="100" r="82" fill="#ca994b" />
      <path fill="#e5bb69" d="M0 100L100 0L200 100L100 200Z" />
      {artwork[id]}
    </svg>
  )
}
