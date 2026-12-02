// The figure that steps out of the doorway. Kept as vector markup so she stays a
// clean, absolute-black shape at any distance instead of a softened bitmap.
// The artwork is cropped to the body itself, so the element's box is the figure.
export const silhouetteViewBox = '140 46 232 956'

export const silhouetteFigure = [
  'M256 46 C212 46 196 76 194 112 C192 152 198 206 204 244 C208 262 218 272 230 276 Q240 268 246 280 Q254 266 262 280 Q270 267 278 278 Q286 266 292 272 C302 266 308 256 310 242 C316 204 320 152 318 112 C316 76 300 46 256 46 Z',
  'M256 179 C238 177 222 164 216 148 C209 128 210 106 217 90 C225 66 240 52 256 52 C272 52 287 66 295 90 C302 106 303 128 296 148 C290 164 274 177 256 179 Z',
  'M240 170 L272 170 L276 212 L236 212 Z',
  'M236 200 C208 203 178 211 158 228 C148 236 144 247 147 260 C156 288 182 320 196 352 C186 380 176 404 172 430 C158 490 150 600 140 698 L372 698 C362 600 354 490 340 430 C336 404 326 380 316 352 C330 320 356 288 365 260 C368 247 364 236 354 228 C334 211 304 203 276 200 Z',
  'M146 238 C155 304 162 354 166 402 C168 444 172 488 175 518 L193 520 C191 488 187 444 185 402 C181 354 178 304 170 238 Z',
  'M366 238 C357 304 350 354 346 402 C344 444 340 488 337 518 L319 520 C321 488 325 444 327 402 C331 354 334 304 342 238 Z',
  'M200 694 C199 724 205 752 209 786 C205 792 204 800 205 812 C208 860 210 908 210 964 L236 964 C238 908 239 860 240 812 C241 800 242 792 240 786 C244 752 251 724 252 694 Z',
  'M312 694 C313 724 307 752 303 786 C307 792 308 800 307 812 C304 860 302 908 302 964 L276 964 C274 908 273 860 272 812 C271 800 270 792 272 786 C268 752 261 724 260 694 Z',
  'M210 962 L236 962 L244 1002 L204 1002 Z',
  'M302 962 L276 962 L268 1002 L308 1002 Z',
] as const

export const silhouetteStrands = [
  'M200 128 Q184 156 192 198',
  'M198 206 Q186 228 198 252',
  'M314 132 Q330 162 320 202',
  'M316 204 Q328 226 316 250',
] as const

/** Inline markup for one absolute-black figure filling its container. */
export const silhouetteMarkup = [
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${silhouetteViewBox}" preserveAspectRatio="none"`,
  ' style="display:block;width:100%;height:100%" aria-hidden="true">',
  '<g fill="#000">',
  ...silhouetteFigure.map(d => `<path d="${d}"/>`),
  '</g><g fill="none" stroke="#000" stroke-width="1" stroke-linecap="round">',
  ...silhouetteStrands.map(d => `<path d="${d}"/>`),
  '</g></svg>',
].join('')
