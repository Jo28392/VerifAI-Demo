export const CONTRACT_VERSION = '1.1';

/** @typedef {'bajo'|'medio'|'alto'} Level */

/** @typedef {Object} Signal
 *  @property {string} id        
 *  @property {string} label     
 *  @property {string} detail    
 *  @property {number} points    
 */



export const IMAGE_HISTORY_KEY = 'vf_image_hashes';

/** @typedef {Object} ImageAnalysis
 *  @property {string} src
 *  @property {'analizada'|'omitida'|'error'} status
 *  @property {string|null} hash 
 *  @property {string[]} flags   
 *  @property {string[]} notes   
 *  @property {ContrastLink[]} links      
 */



/** @typedef {Object} SentenceAnalysis
 *  @property {string} text
 *  @property {boolean} isTitle
 *  @property {number|null} negative     
 *  @property {string[]} rules           
 *  @property {'alta'|'media'|null} mark 
 */

/** @typedef {Object} MlInfo
 *  @property {string} model
 *  @property {number} analyzed   
 *  @property {number} total      
 *  @property {number} flagged    
 *  @property {number} ms
 */

/** @typedef {Object} TextAnalysis
 *  @property {string} engine    
 *  @property {number} score     
 *  @property {Level} level
 *  @property {Signal[]} signals
 *  @property {SentenceAnalysis[]} sentences   
 *  @property {MlInfo|null} ml
 */


/** @typedef {Object} ContrastLink
 *  @property {string} label
 *  @property {string} url
 */

/** @typedef {Object} AnalysisResult
 *  @property {string} version
 *  @property {'ok'|'insuficiente'|'error'} status
 *  @property {string|null} message
 *  @property {{title:string, hostname:string}} page   
 *  @property {TextAnalysis|null} text
 *  @property {ImageAnalysis[]} images
 *  @property {ContrastLink[]} contrastLinks
 *  @property {{analyzedAt:string, durationMs:number}} meta
 */

/** @returns {AnalysisResult} */
export function createResult(overrides = {}) {
  return {
    version: CONTRACT_VERSION,
    status: 'ok',
    message: null,
    page: { title: '', hostname: '' },
    text: null,
    images: [],
    contrastLinks: [],
    meta: { analyzedAt: new Date().toISOString(), durationMs: 0 },
    ...overrides
  };
}

export function createErrorResult(message) {
  return createResult({ status: 'error', message });
}