/*! @hebcal/hdate v0.23.1, distributed under GPLv2 or later https://www.gnu.org/licenses/gpl-2.0.txt */
/**
 * Removes niqqud from Hebrew string
 * @example
 * hebrewStripNikkud('אֱלוּל');     // 'אלול'
 * hebrewStripNikkud('חֶשְׁוָן');   // 'חשון'
 */
export function hebrewStripNikkud(str) {
    if (typeof str !== 'string') {
        throw new TypeError(`bad nikkud str: ${str}`);
    }
    const a = str.normalize();
    // now strip out niqqud and trope
    return a.replace(/[\u0590-\u05bd]/g, '').replace(/[\u05bf-\u05c7]/g, '');
}
//# sourceMappingURL=hebrewStripNikkud.js.map