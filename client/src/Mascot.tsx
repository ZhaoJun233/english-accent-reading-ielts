export function Mascot() {
  return <svg className="mascot" viewBox="0 0 400 250" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="shell" x1="0.3" y1="0" x2="0.7" y2="1"><stop stopColor="#fff"/><stop offset=".6" stopColor="#f5faff"/><stop offset="1" stopColor="#aac5ff"/></linearGradient>
      <linearGradient id="band" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#60ddff"/><stop offset=".6" stopColor="#2386ff"/><stop offset="1" stopColor="#1452fa"/></linearGradient>
      <linearGradient id="ear" x1="0" y1="0" x2="0.6" y2="1"><stop stopColor="#92efff"/><stop offset="1" stopColor="#3a9bff"/></linearGradient>
      <path id="spark" d="M0-13Q1-1 12 0Q1 1 0 13Q-1 1-12 0Q-1-1 0-13" fill="currentColor"/>
    </defs>
    <g opacity=".37" stroke="#b8edff"><ellipse cx="211" cy="145" rx="186" ry="68" transform="rotate(-16 211 145)"/><ellipse cx="211" cy="145" rx="200" ry="80" transform="rotate(-16 211 145)" strokeDasharray="3 9"/></g>
    <g color="#fff"><use href="#spark" x="37" y="149"/><use href="#spark" x="312" y="48"/><use href="#spark" transform="translate(365 174) scale(.65)"/></g>
    <g color="#8febff"><use href="#spark" x="106" y="202"/><use href="#spark" transform="translate(151 33) scale(.65)"/><circle cx="347" cy="76" r="4" fill="currentColor"/></g>
    <g transform="rotate(-10 81 70)"><path d="M42 65C42 45 58 32 83 32C109 32 126 45 126 65C126 77 119 86 108 92L112 108L93 98C66 102 42 88 42 65Z" fill="#fff"/>
      <text x="84" y="77" fill="#1552ff" textAnchor="middle" fontFamily="Nunito, sans-serif" fontSize="33" fontWeight="1000">Hi!</text></g>
    <ellipse cx="221" cy="235" rx="69" ry="8" fill="#2518b4" opacity=".27"/>
    <g transform="rotate(-8 217 141)">
      <path d="M173 177Q130 141 123 157Q113 178 158 199M272 168Q308 161 316 135C320 120 341 126 336 147Q326 187 278 195" fill="url(#shell)"/>
      <path d="M184 189Q160 206 171 218Q185 232 207 204M238 202Q258 231 272 218Q283 205 257 186" fill="url(#shell)"/>
      <ellipse cx="216" cy="177" rx="59" ry="39" fill="url(#shell)"/>
      <path d="M149 128C136 17 295 14 291 127" stroke="#2024ac" strokeWidth="23" strokeLinecap="round"/>
      <path d="M148 124C136 12 295 9 291 122" stroke="url(#band)" strokeWidth="17" strokeLinecap="round"/>
      <path d="M154 79Q170 36 224 37" stroke="#b4f4ff" strokeWidth="4" strokeLinecap="round"/>
      <path d="M140 131C140 88 170 60 217 60C267 60 294 89 294 132C294 168 263 186 215 186C168 186 140 167 140 131Z" fill="url(#shell)"/>
      <path d="M165 102Q179 77 205 75" stroke="white" strokeWidth="8" strokeLinecap="round"/>
      <g fill="#101f67"><ellipse cx="183" cy="124" rx="7" ry="11"/><ellipse cx="242" cy="124" rx="7" ry="11"/>
        <path d="M201 137Q213 141 225 137C226 156 201 156 201 137Z"/></g>
      <path d="M205 148Q213 141 221 148Q214 155 205 148" fill="#967bff"/>
      <g fill="#fff"><circle cx="185" cy="120" r="2.4"/><circle cx="244" cy="120" r="2.4"/></g>
      <g fill="#b8b5ff"><ellipse cx="173" cy="140" rx="10" ry="5"/><ellipse cx="253" cy="140" rx="10" ry="5"/></g>
      <g transform="rotate(-6 142 128)"><rect x="128" y="104" width="30" height="57" rx="14" fill="#2428a5"/><rect x="120" y="105" width="27" height="52" rx="13" fill="url(#band)"/><rect x="120" y="111" width="15" height="36" rx="8" fill="url(#ear)"/></g>
      <g transform="rotate(7 290 129)"><rect x="274" y="103" width="32" height="60" rx="15" fill="#2428a5"/><rect x="284" y="101" width="32" height="58" rx="15" fill="url(#band)"/><rect x="297" y="109" width="20" height="40" rx="10" fill="url(#ear)"/></g>
      <path d="M292 151Q290 180 246 175" stroke="#2428a5" strokeWidth="5" strokeLinecap="round"/><rect x="234" y="168" width="22" height="12" rx="6" fill="#2428a5"/>
      <path d="M202 198v-4m7 7v-10m7 13v-16m7 13v-10m7 7v-4" stroke="#2466ff" strokeWidth="4" strokeLinecap="round"/>
    </g>
    <path d="M337 110l6-11m4 18 12-6m-8 17h10" stroke="#abeaff" strokeWidth="5" strokeLinecap="round"/>
  </svg>;
}
