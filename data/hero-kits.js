// Mechanic-First Hero Kit Profiles (Zero Arbitrary Tiers!)
// Every hero is evaluated purely by WHAT IT ACTUALLY DOES in real RoV games:
//   - kitBadge: Concise Thai mechanical identity shown on hero cards (replaces fake S+/S/A/B tiers!)
//   - winRole: Exact Thai explanation of how this hero wins games / fits comps
//   - mechanics: Structured capability tags used by Conditional Win-Condition & Bayesian Mind-Game Engines

window.RovDraft = window.RovDraft || {};

(function (ns) {
  // Explicit bespoke kit badges & win roles for iconic/high-impact RoV heroes
  const EXPLICIT_KITS = {
    // 2025-2026 Newest & Mechanics Specialists
    rouie:      { badge: 'วาร์ปแมพ',    role: 'เปิดวงวาร์ปพากลับบ้าน/เติมไฟต์ข้ามแมพ ชนะด้วย Macro กดดัน 2 เลนพร้อมกัน' },
    dolia:      { badge: 'รีอัลติ',     role: 'รีเซ็ตคูลดาวน์อัลติเพื่อนร่วมทีม เปลี่ยนทีมไฟต์ด้วยอัลติ 2 ชุดติด' },
    dyadia:     { badge: 'ปั๊มเงิน+ฮีล', role: 'ขโมย/ปั๊มทองเร่งไอเทมให้เพื่อน+เชื่อมฮีล ชนะด้วยการทิ้งห่างการเงิน' },
    flowborn:   { badge: 'แครี่สเกล', role: 'Flowborn (Marksman) แครี่สเกลแรง คุมระยะและยิงทีมไฟต์เลทเกม (เมต้า 2026)' },
    tamyn:      { badge: 'โถมเดือด',    role: 'ไฟต์เตอร์สายโถมยื้อไฟต์และเบิร์สต์แรง คุมเลนดาร์ก/ป่าและเปิดไฟต์ได้เอง' },
    evita:      { badge: 'เบิร์สต์พริ้ว', role: 'เมจสกิลแรงคล่องตัวสูง เติมไฟต์ไวและระเบิดแถวหลังได้รวดเร็ว' },
    edras:      { badge: 'สลับร่าง',    role: 'เลือกเล่นร่างแสง (โป๊ก/กันบ้านแรง) หรือร่างมืด (แยกดัน/กัน CC) ตามรูปเกม' },
    goverra:    { badge: 'ป้อมหุ่น',    role: 'เสกกองทัพหุ่นยนต์ดันป้อมและคุมโซน กดดันป้อมกลางแตกไวมาก' },
    billow:     { badge: 'ฉลามรีเซ็ต',  role: 'พุ่งล้วงแถวหลังและรีเซ็ตสกิลต่อเนื่อง เก่งทั้งป่าและดาร์กสเลเยอร์' },
    boltbaron:  { badge: 'โถมสายฟ้า',   role: 'ไฟต์เตอร์ดาเมจเวทโถมกลางวงไฟต์ ปิดจุดอ่อนทีมที่ขาดดาเมจเวท' },
    heino:      { badge: 'ย้อนเวลา',    role: 'โป๊กระยะไกล+ย้อนเวลาคืนเลือด/ชุบป้อม เป็นแกนทีมไฟต์และกันบ้านสุดโหด' },
    biron:      { badge: 'เกราะชนเลน',  role: 'กดเลนต้นเกมโหด มีเกราะหนาและฮีลตัวเอง ยืนชนแนวหน้าได้สบาย' },
    charlotte:  { badge: 'ลดสปีดตี',   role: 'ลดความเร็วโจมตีศัตรูและฟันต่อเนื่อง แก้ทางไฟต์เตอร์/แครี่ตีเร็ว' },
    erin:       { badge: 'แครี่เวท',    role: 'แครี่ดาเมจเวท พริ้วและโป๊กแรง แก้ทางคอมพ์ที่ศัตรูออกเกราะกันกายภาพหนัก' },
    ming:       { badge: 'สายจูงบัฟ',  role: 'เชื่อมต่อบัฟพลังโจมตี+ฮีล ปั้นแครี่หรือไฟต์เตอร์ให้โหดทะลุขีดจำกัด' },
    stuart:     { badge: 'กัน AD 100%', role: 'สกิล 2 อมตะต่อดาเมจกายภาพ ปิดตายแครี่และป่า AD ฝั่งตรงข้าม' },
    bijan:      { badge: 'ขี่รถข้ามแมพ', role: 'อัลติพาเพื่อนขี่รถพุ่งเปิดไฟต์ข้ามแผนที่ ดักจับตายได้ทุกเลน' },
    bonnie:     { badge: 'ขังกันล้วง',  role: 'สกิลจับล็อกพื้นที่และสตั๊นหมู่ ปิดทางเข้าของแอสซาซินสายล้วง' },
    kaine:      { badge: 'หายตัวเบิร์สต์', role: 'หายตัวเดินป่วนทั้งแมพและเบิร์สต์ปิดตัวบาง บังคับศัตรูต้องออกของส่อง' },
    teeri:      { badge: 'ยิงทะลุหมู่', role: 'กงจักรยิงชิ่งทะลุหลายเป้าหมาย ละลายทีมไฟต์และเคลียร์เวฟเร็วมาก' },
    helen:      { badge: 'ฮีลยกทีม',   role: 'ฮีลเลือดมหาศาลให้เพื่อนรอบตัว ชนะไฟต์ยื้อแบบที่ศัตรูเทรดเลือดไม่ไหว' },
    yue:        { badge: 'โป๊กตัดเลือด', role: 'สกิลกรรไกรระยะไกลมาก ตัดเลือดศัตรูครึ่งหลอดก่อนเริ่มทีมไฟต์' },
    yan:        { badge: 'เลทเกมอมตะ',  role: 'สเกลเลทเกมโหดสุดในเกม รำสกิลหลบดาเมจและกวาดทีมไฟต์คนเดียว' },
    aya:        { badge: 'เกาะหัวเกราะ', role: 'เกาะหัวเพื่อนแจกเกราะหนา+สโลว์+แปลงศัตรู ปั้นแนวหน้าให้ฆ่าไม่ตาย' },
    tachi:      { badge: 'True แนวหน้า', role: 'ปลดผนึกฟันดาเมจจริงพร้อมเกราะหนา ชนไฟต์และละลายแทงก์ได้ดี' },

    // Core Classic Pro Staples
    florentino: { badge: 'True %HP',    role: 'เก็บดอกฟันดาเมจจริงตาม %HP ชนะ 1v1 เลนดาร์กและละลายแทงก์ทุกตัว' },
    yena:       { badge: 'คอมโบใบ้',    role: 'เปลี่ยนโหมดดาบหนักกัน CC + ใบ้เบิร์สต์ ดักพุ่มเก็บตัวบางในชุดเดียว' },
    riktor:     { badge: 'Flex พุ่ม',   role: 'สลับสถานะตามภูมิประเทศ โยกได้ทั้ง DSL/โรม เติมไฟต์และเช็กพุ่มดีเยี่ยม' },
    omen:       { badge: 'ล่ามโซ่ขัง',  role: 'อัลติล่ามโซ่ขังตัวพริ้วหนีไม่ได้ + แยกดันป้อมไวมาก' },
    ryoma:      { badge: 'กดต้นเกม',    role: 'ระยะแทงไกล กดเลนต้นเกมและบุกป่าเลเวล 1-4 โหดที่สุดตัวหนึ่ง' },
    veres:      { badge: 'ดูดเลือด+True', role: 'ปั่นโซ่ดูดเลือด+อัลติดาเมจจริง ยิ่งโดนรุมยิ่งอึด ชนะไฟต์ยื้อหน้าออบเจ็กต์' },
    qi:         { badge: 'ผลักชนกำแพง', role: 'สตั๊นชนกำแพงเบิร์สต์ปิดตายในเสี้ยววิ พลิกทีมไฟต์ในป่าได้ทันที' },
    airi:       { badge: 'True แยกดัน', role: 'พริ้วที่สุดในเลนดาร์ก+ดาเมจจริง ช่วงเลทเกมแยกดันและล้วงแครี่โหดมาก' },
    zuka:       { badge: 'ล้วงเบิร์สต์', role: 'พุ่ง 4 จังหวะเข้าถึงตัวแครี่/เมจแถวหลังไว ปิดงานแล้วหนีออกได้' },
    superman:   { badge: 'ไถป่วนไฟต์', role: 'เดินเกมเร็วที่สุดในแมพ ไถแยกตำแหน่งศัตรูไม่ให้ตั้งรูปขบวนไฟต์' },
    maloch:     { badge: 'ปาด True ใหญ่', role: 'โดดเปิดวงไฟต์ใหญ่+ปาดดาเมจจริงกว้าง ละลายแนวหน้าแทงก์ศัตรู' },
    marja:      { badge: 'อมตะ+Flex',   role: 'กดดันเลนเก่ง มีอัลติอมตะเอาตัวรอดได้ โยกหลอกได้ทั้ง DSL/กลาง' },
    skud:       { badge: 'แทงก์หมัดหนัก', role: 'เลือดเยอะมหาศาล+ชกเบิร์สต์แถวหลัง ชนเปิดทางให้ทีมได้ทุกไฟต์' },
    taara:      { badge: 'รีเลือดอมตะ', role: 'อัลติเด้งเลือดมหาศาล ยืนค้ำไฟต์และแยกดันจนศัตรูต้องส่ง 2-3 คนมาหยุด' },
    max:        { badge: 'ตัดฮีล+บิน',  role: 'ตัดฮีลติดตัว+อัลติเปิดแมพทั้งแผนที่แล้วบินลงหัวตัวบาง/ซัพฮีล' },
    volkath:    { badge: 'ขี่ม้าไม่ตาย', role: 'ลงจากม้าเป็นอมตะชั่วคราว กล้าพุ่งไดฟ์ป้อมและโถมเปิดไฟต์ลึกสุดๆ' },
    nakroth:    { badge: 'คุมแมพไวสุด', role: 'พริ้วที่สุดในเกม แยกดัน-ขโมยป่า-ชิงจังหวะออบเจ็กต์กดดันทั้งแมพ' },
    aoi:        { badge: 'โหนสลิงล้วง', role: 'โหนสลิงข้ามกำแพงล้วงเก็บแถวหลังแบบไม่ทันตั้งตัวแล้วโดดหนี' },
    keera:      { badge: 'ป่าเวททะลุ',  role: 'ทะลุกำแพงลอบฆ่าด้วยดาเมจเวทมหาศาล + สกิลหลบดาเมจ' },
    paine:      { badge: 'ป่าเวทใบ้',   role: 'พุ่งข้ามจอเปิดด้วยใบ้+เบิร์สต์เวท ปิดตัวบางต้นถึงกลางเกมไวมาก' },
    elandorr:   { badge: 'ผีเสื้อพริ้ว', role: 'หลอกตำแหน่งด้วยผีเสื้อ ตีออบเจ็กต์มังกร/ดาร์กไวและคุมเกมต้นเกมโหด' },
    kriknak:    { badge: 'เบิร์สต์วันช็อต', role: 'บินลงเบิร์สต์เก็บตัวบางตายใน 1 วิ หิมะถล่มต้นเกมได้ไวมาก' },
    bright:     { badge: 'ไม่ตาย 3 วิ', role: 'อัลติยื้อชีวิตไม่ตาย+ยิงดาเมจจริง พลิกไฟต์เลทเกมได้แม้เลือดเหลือ 1' },
    zill:       { badge: 'อมตะล้วงเวท', role: 'อัลติอมตะไม่ตกเป็นเป้า ล้วงเก็บแถวหลังด้วยดาเมจเวท' },
    enzo:       { badge: 'เกี่ยวเหวี่ยง', role: 'เกี่ยวเหวี่ยงศัตรูกลับมาให้ทีมรุม เล่นได้ทั้งป่าและโรมมิ่ง' },
    sinestrea:  { badge: 'แลกเลือด+หายตัว', role: 'สลับร่างยิง/ฟัน หายตัวซุ่ม+อัลติสลับเลือดพลิกไฟต์ได้โหดมาก' },
    fennik:     { badge: 'ตีป้อม/มังกรไว', role: 'ละลายมังกร-ดาร์กสเลเยอร์-ป้อมไวที่สุดในเกม พร้อมสกิล 2 อมตะ' },
    lindis:     { badge: 'เปิดพุ่ม+กับดัก', role: 'สกิล 1 ส่องวิชั่นกว้าง+กับดัก แก้ทางตัวหายตัวและดักพุ่ม' },
    murad:      { badge: 'ตอดอมตะ',     role: 'เก็บสแต็กแล้ววาร์ปมาปาดอัลติอมตะ ตอดเลือดแถวหลังฟรีๆ' },
    zanis:      { badge: 'ล้าง CC+True', role: 'สกิล 1 ล้างสโลว์/CC พุ่งสับดาเมจจริงสโนว์บอลไวมาก' },
    theflash:   { badge: 'วาร์ปตอดเวท', role: 'พุ่งตอดแล้วดึงกลับจุดเดิม+อัลติอมตะรวบ ป่วนแถวหลังได้ปลอดภัย' },

    // Mid Mages
    liliana:    { badge: 'ครบเครื่องเลท', role: 'มีทั้งโป๊กไกล สตั๊น หนีไว และร่างจิ้งจอกปิดงาน เก่งจัดช่วงเลทเกม' },
    tulen:      { badge: 'อัลติรีเซ็ต', role: 'เก่งต้นเกมสโนว์บอลไว อัลติยิงปิดงานแล้วลดคูลดาวน์ไล่เก็บต่อ' },
    raz:        { badge: 'โป๊ก+ผลัก',   role: 'ลูกไฟโป๊กแรง+คอมโบต่อยผลักจับตาย ดักพุ่มและเปิดไฟต์ได้เอง' },
    krixi:      { badge: 'ยก+เบิร์สต์', role: 'คอมโบยกสตั๊น+อัลติง่ายแต่แรงมหาศาล ชนะไฟต์เร็วและเคลียร์เวฟไว' },
    zata:       { badge: 'บินข้ามแนวหน้า', role: 'บินอมตะข้ามแทงก์ไประเบิดแครี่/เมจที่ไร้สกิลหนี' },
    iggy:       { badge: 'ระเบิดไกล',   role: 'ปาระเบิดตอดและอัลติยิงข้ามจอ เคลียร์เวฟ/กันบ้าน/กดซัพฮีลโหดมาก' },
    lorion:     { badge: 'บอลดำยกหมู่', role: 'คุมโซนด้วยบอลดำ+อัลติยกทั้งทีม ชนะทีมไฟต์หน้าออบเจ็กต์ขาดลอย' },
    lauriel:    { badge: 'รำ True อมตะ', role: 'สกิล 2 อมตะ+ระเบิดดาเมจจริง ยิ่งศัตรูยืนเกาะกลุ่มแทงก์ยิ่งรำไม่ตาย' },
    dirak:      { badge: 'โล่กันกระสุน', role: 'กางโล่ลบโปรเจกไทล์ทุกชนิด แก้ทางคอมพ์โป๊กและกันบ้านดีที่สุด' },
    aleister:   { badge: 'ล็อกตาย',     role: 'อัลติล็อกเป้าหมายล้างไม่ได้ ปิดตายแอสซาซินสายล้วงทุกตัว' },
    ilumia:     { badge: 'อัลติเปิดแมพ', role: 'เปิดวิชั่นศัตรูทั้ง 5 คนพร้อมสตั๊นข้ามแมพ แก้ทางตัวหายตัวและดักพุ่ม' },
    veera:      { badge: 'สตั๊นวันช็อต', role: 'สตั๊นล็อกเป้า+เบิร์สต์ปิดตัวล้วงที่พุ่งเข้ามาได้ทันที' },
    kahlii:     { badge: 'กันบ้านยิงรัว', role: 'อัลติยิงรัวไกล เคลียร์ครีปกันป้อมบ้านและชิงป้อมดีเยี่ยม' },
    gildur:     { badge: 'โป๊ก+สตั๊นวง', role: 'ยิงสกิล 2 โป๊กไกลและสตั๊นถี่ + อัลติขังวงไฟต์ใหญ่' },

    // Abyssal Marksmen
    hayate:     { badge: 'True ละลายแทงก์', role: 'ปาดาวดาเมจจริง+พริ้วมาก เป็นตัวแก้ทางคอมพ์แทงก์หนาอันดับ 1' },
    violet:     { badge: 'กลิ้งโป๊กป้อม', role: 'กลิ้งยิงไกลแรงมหาศาล ทั้งตอดป้อมและเบิร์สต์ตัวบางเลทเกม' },
    elsu:       { badge: 'สไน+หวอดแมพ', role: 'วางหวอดเปิดวิชั่นฟรี+ซูมยิงตัดเลือดไกล กดดันเลนและกันตัวหายตัว' },
    capheny:    { badge: 'เดินยิงละลาย', role: 'เดินยิงต่อเนื่องไม่หยุด+เลเซอร์ไกล เลทเกมยิงละลายทุกอย่างถ้ามีคนเซฟ' },
    valhein:    { badge: 'กดเลน+สตั๊น', role: 'กดเลนมังกรต้นเกมแรงที่สุด มีสตั๊นล็อกเป้าและดันป้อมไวมาก' },
    thorne:     { badge: 'กระสุนสีเลท', role: 'ผสมกระสุนสตั๊น/ดาเมจจริง/คริ เลทเกมยิง 2-3 นัดหายทั้งทีม' },
    laville:    { badge: 'กัน CC+ยิงชิ่ง', role: 'สกิล 2 กันสถานะ+อัลติยิงสตั๊นข้ามแมพ เลทเกมยิงชิ่ง 3 เป้าพร้อมกัน' },
    slimz:      { badge: 'หอกสตั๊น+True', role: 'ปาหอกสตั๊นนาน+อัลติยิงทะลุแทงก์ เลทเกมโหดมาก' },
    telannas:   { badge: 'ยิงไกลสุด',   role: 'เปิดสกิล 1 ระยะยิงไกลมาก ชิงป้อมและยิงฟรีถ้ามีแนวหน้า+ตัวเซฟหนา' },
    yorn:       { badge: 'True รัวเลท', role: 'สกิลติดตัวยิงรัวดาเมจจริงตาม %HP ละลายทั้งแทงก์และทีมศัตรูเลทเกม' },

    // Support / Roaming
    thane:      { badge: 'ดันเปิด+เซฟ', role: 'ถึกมาก ดันเปิดไฟต์หรือผลักตัวล้วงออกจากแครี่+อัลติดาเมจจริง' },
    zip:        { badge: 'อมเซฟ+โยกครีป', role: 'อมเพื่อนหนีจากความตายได้ 100% + อมครีปคุมเวฟ/เปิดไฟต์เหนือชั้น' },
    teemee:     { badge: 'ชุบ+ปั๊มเงิน', role: 'ปั๊มเงินให้แครี่เกิดไว+อัลติชุบชีวิตเพื่อนกลางวงไฟต์' },
    krizzix:    { badge: 'หายตัวดูดรวบ', role: 'พาทีมหายตัวเปิดไฟต์+ดูดรวบศัตรู+อัลติส่องตัวหายตัวรอบข้าง' },
    lumburr:    { badge: 'เกราะ+กันหลัง', role: 'แจกเกราะ+ลดดาเมจศัตรู+ยกเปิด/กันล้วง ครบเครื่องสายเซฟและเปิด' },
    baldum:     { badge: 'ฝังดินตัดไฟต์', role: 'งัดศัตรูกลับ+อัลติฝังดินแยกทีมศัตรูหรือตัดจังหวะโถม' },
    grakk:      { badge: 'ดึงจับตาย',   role: 'ดึงศัตรูตัวบางมาปิดสกอร์ก่อนเริ่มไฟต์ กดดันพื้นที่ศัตรูตลอดเกม' },
    arum:       { badge: 'ล็อกตายสิงโต', role: 'อัลติล็อกตายแบ่งดาเมจ ปิดตายตัวล้วงพริ้วและบุกป่าเลเวล 1 โหดสุด' },
    ybneth:     { badge: 'ตบรวบ+ถึกสุด', role: 'ตบรวบศัตรู+อัลติยึดพื้นที่และเด้งเลือด คุมโซนหน้าออบเจ็กต์อันดับ 1' },
    mina:       { badge: 'ยั่วยุ+ปั่น True', role: 'เกี่ยว+ยั่วยุ+ปั่นดาเมจจริง แก้ทางแครี่ยิงรัวได้ชะงัด' },
    toro:       { badge: 'วัวกัน CC',   role: 'ติดตัวกันสถานะ+ลดดาเมจ เดินชนเปิดทางรับสกิลแทนทีมได้หมด' },
    xeniel:     { badge: 'โดดลงหัวเซฟ', role: 'อัลติวาร์ปลงหัวเพื่อนทั่วแมพพร้อมฮีล+ลดดาเมจ เล่นแยกดัน 4-1 โหด' },
    cresht:     { badge: 'แปลงร่างเกราะ', role: 'แปลงร่างปลาหมึกยักษ์ได้เกราะมหาศาล+ผลักเปิดไฟต์กลางป้อม' },
    annette:    { badge: 'พายุกันล้วง', role: 'กางอัลติพายุผลักตัวโถมออกหมด ปกป้องแครี่/เมจไร้หนีได้สมบูรณ์' },
    alice:      { badge: 'ใบ้หมู่+เกราะ', role: 'อัลติใบ้+สโลว์กว้าง ตัดคอมโบสกิลศัตรูในไฟต์เลทเกม' },
    chaugnar:   { badge: 'ช้างล้าง CC', role: 'อัลติล้างสถานะ CC ให้เพื่อนทั้งทีม แก้ทางคอมพ์สตั๊นหนัก 100%' },
    omega:      { badge: 'สตั๊นป้อม',   role: 'สกิลหยุดป้อมและตีป้อมแรงมาก เดินเกมเร่งปิดป้อมต้นเกมไว' },
    arduin:     { badge: 'เกราะ+ดูดเลือด', role: 'เปิดไฟต์ถึก มีเกราะและดูดเลือดเมื่อเลือดต่ำ ยืนชนไฟต์ยื้อได้ดี' },

    // Completed Remaining 31 Roster Kits (129/129 Full Explicit Coverage)
    allain:      { badge: 'ดาบคู่ True',   role: 'อัลติเกาะหัวแล้วปั่นดาเมจจริงตามเวลา+ฟันรัว ชนะ 1v1 และละลายแทงก์ช่วงกลาง-เลท' },
    wonderwoman: { badge: 'เชือก+โล่เปิด', role: 'ดึงเชือกเปิดไฟต์+อัลติแจกเกราะหมู่ให้เพื่อน ชนแนวหน้าและคุมไฟต์หน้าออบเจ็กต์' },
    lubu:        { badge: 'ดูดเลือดชนยับ', role: 'พุ่ง 3 จังหวะ+อัลติดูดเลือดมหาศาล กดดันเลนดาร์กและไฟต์ยื้อกลางเกม' },
    amily:       { badge: 'เตะเดี่ยวแรง', role: 'ติดตัวเตะเป้าเดี่ยวแรงจัด+อัลติลดดาเมจและเบิร์สต์ ชนะ 1v1 และดักพุ่มเก็บตัวบาง' },
    errol:       { badge: 'แขนดูดเลือด',  role: 'อมตะลอยกลางอากาศแล้วทุบสตั๊นหมู่+ดูดเลือดสูง โถมเปิดและยื้อไฟต์ได้' },
    astrid:      { badge: 'อัลติอมตะปาด', role: 'ติดตัวมีเกราะ+อัลติอมตะปาดดาเมจจริงเป็นวงกว้าง พุ่งชนเปิดไฟต์ได้ปลอดภัย' },
    roxie:       { badge: 'ลากไฟเผา',     role: 'อัลติลากเป้าหมายข้ามกำแพง+วิ่งปล่อยไฟเผาต่อเนื่อง ดึงตัวสำคัญมาให้ทีมรุม' },
    kilgroth:    { badge: 'ปลากัน CC ดัน', role: 'อัลติกันสถานะ CC + ตีเร็วดูดเลือด แยกดันป้อมเลทเกมแทบไม่มีใครหยุดได้' },
    dextra:      { badge: 'อมตะสะท้อน',   role: 'อัลติเปลี่ยนดาเมจที่โดนเป็นเลือดแทน ทนเบิร์สต์และยืนชนรับสกิลแทนทีมได้' },
    arthur:      { badge: 'ดาบใบ้+ชนง่าย', role: 'สกิล 1 วิ่งเร็ว+ใบ้ อัลติกระโดดทุบเปิดวง ยืนชนแนวหน้าและล็อกตัวป่วนได้ดี' },
    zephys:      { badge: 'หอกอึดล้วง',   role: 'เลือดยิ่งน้อยยิ่งถึก โดดอัลติยกสตั๊นล้วงแครี่ได้เรื่อยๆ โดยไม่ตายง่าย' },
    butterfly:   { badge: 'ฆ่ารีเซ็ตสกิล', role: 'ฆ่าหรือช่วยฆ่าแล้วรีเซ็ตคูลดาวน์ทุกสกิลทันที ไล่เก็บกวาดทั้งทีมเมื่อมีตัวเปิด' },
    wukong:      { badge: 'ลิงหายตัวคริ', role: 'หายตัวเข้าใกล้แล้วทุบคริเบิร์สต์แรงจัด เก่งจัดช่วงเลทเกมเก็บแครี่ใน 2 ที' },
    quillen:     { badge: 'ลอบแทงหลังรี', role: 'หายตัวอ้อมตีจากด้านหลังติดคริ 100% + รีเซ็ตสกิลเมื่อฆ่าได้ สโนว์บอลไวมาก' },
    rourke:      { badge: 'กัน CC ระเบิดป้อม', role: 'อัลติเกราะหนา+กัน CC 100% พุ่งชิดระเบิดตัวบางและตีป้อม/มังกรต้นเกมไวมาก' },
    natalya:     { badge: 'เลเซอร์เบิร์สต์', role: 'เคลียร์ครีปไวที่สุดต้นเกม+อัลติยิงเลเซอร์ละลายทั้งแทงก์และตัวบางถ้ามีตัวล็อกให้' },
    ignis:       { badge: 'สตั๊น+เผาต่อเนื่อง', role: 'คอมโบมาร์กไฟสตั๊นต่อเนื่อง+สกิลอัลติดาเมจจริงเป็นวง ป่วนทีมไฟต์และกันบ้านดี' },
    darcy:       { badge: 'วาปดึง+เบิร์สต์', role: 'อัลติดึงศัตรูกลับจุดเดิมเป็นวงกว้าง คอมโบเบิร์สต์เวทปิดตัวพริ้วได้เฉียบขาด' },
    sephera:     { badge: 'โป๊ก+อัลติอมตะฮีล', role: 'โป๊กสโลว์ต่อเนื่อง+อัลติอมตะฮีลหมู่ ซัพพอร์ต/เมจคุมจังหวะทีมไฟต์และกันล้วง' },
    ishar:       { badge: 'ฟูบอลขังวง',   role: 'เสกเจ้าขนฟูช่วยชน/ตีป้อม+อัลติขังวงกลม กันตัวล้วงและกดดันป้อมได้ดี' },
    diaochan:    { badge: 'แช่แข็งคอมโบ', role: 'แช่แข็งสตั๊นนานมาก+อัลติพายุหิมะวงใหญ่ ปิดเกมในทีมไฟต์ถ้ามีตัวล่อ/ซ้อน' },
    mganga:      { badge: 'พิษฮีลหมู่',    role: 'สะสมพิษระเบิด+ฮีลเลือดให้เพื่อนทั้งทีม ชนะไฟต์ยืดเยื้อหน้าออบเจ็กต์' },
    azzenka:     { badge: 'ทรายยก+กลายเป็นหิน', role: 'อัลติพายุทรายคุมพื้นที่+สกิลสตั๊นกลายเป็นหิน คุมโซนหน้ามังกร/ดาร์กดีเยี่ยม' },
    preyta:      { badge: 'มังกรสาดเวท',  role: 'ชาร์จพลังเป่าไกล+อัลติยิงปกติเป็นเวทวงกว้าง เคลียร์เวฟกันบ้านและทีมไฟต์แรง' },
    jinna:       { badge: 'อัลติลดดาเมจโถม', role: 'กดอัลติลดดาเมจที่ได้รับแล้ววิ่งเบียดกลางวงไฟต์ ป่วนตัวบางและทนไฟต์ได้ดี' },
    celica:      { badge: 'ตั้งป้อมยิงไกล', role: 'ตั้งป้อมปืนใหญ่ระยะยิงไกลสุดขอบจอ ชิงป้อมและคุมโซนหน้าออบเจ็กต์ขาดลอย' },
    wisp:        { badge: 'ปืนใหญ่ระเบิดหมู่', role: 'ยิงกระจายคริวงกว้าง+อัลติทิ้งระเบิดลงพื้นที่ ละลายทีมไฟต์เมื่อมีตัวรวบให้' },
    moren:       { badge: 'สะสมเกราะ+ดูดเลือด', role: 'ยิ่งยิงยิ่งได้เกราะถึก+ดูดเลือดสูง ช่วงเลทเกมยืนไฟต์ชนตัวล้วงได้ดีกว่าแครี่ทั่วไป' },
    ormarr:      { badge: 'ทุบสตั๊นเดินเกม', role: 'สตั๊นถี่ตั้งแต่เลเวล 1-2 เดินเกมบุกป่าและเปิดไฟต์ต้นเกมดุดันมาก' },
    ata:         { badge: 'กางเรือขัง+รีเลือด', role: 'อัลติกางกำแพงเรือขังศัตรู+ฟื้นเลือดจากแถบเทา คุมพื้นที่ไฟต์หน้าป้อมดีมาก' },
    wiro:        { badge: 'ชุบชีวิต+งัดชน', role: 'มีชีวิตสำรองคืนชีพ+สกิลผลักชน/ทุบยก ชนเปิดไฟต์และรับดาเมจให้ทีมได้ดี' }
  };

  // Mechanical capability sets for granular CC, combat profile, power spikes, and flex viability
  const SETS = {
    suppression:  new Set(['arum', 'aleister', 'omen', 'roxie']),
    knockup:      new Set(['ybneth', 'toro', 'baldum', 'krixi', 'lorion', 'thane', 'lumburr', 'raz', 'qi', 'cresht', 'wiro', 'ata', 'ormarr', 'zephys', 'bijan', 'maloch', 'riktor', 'wukong', 'superman', 'errol', 'dolia', 'azzenka', 'arthur', 'lubu', 'amily', 'florentino', 'arduin', 'omega', 'tamyn', 'billow']),
    silence:      new Set(['yena', 'paine', 'alice', 'arthur', 'marja']),
    displacement: new Set(['grakk', 'enzo', 'mina', 'superman', 'baldum', 'thane', 'raz', 'qi', 'ata', 'annette', 'riktor', 'yena', 'cresht', 'darcy', 'roxie', 'veres', 'zip', 'skud', 'wiro', 'wonderwoman', 'lumburr']),
    zone:         new Set(['dirak', 'bonnie', 'goverra', 'lorion', 'ata', 'azzenka', 'diaochan', 'ishar', 'ybneth', 'yue', 'iggy', 'ignis', 'natalya', 'gildur', 'annette', 'heino', 'preyta', 'darcy', 'celica', 'wisp', 'alice']),
    hardCCExtra:  new Set(['veera', 'valhein', 'laville', 'slimz', 'ilumia', 'aleister', 'arum', 'diaochan', 'gildur', 'bonnie', 'ignis', 'sephera', 'dyadia', 'teemee', 'krizzix', 'astrid', 'skud', 'airi', 'kaine', 'biron', 'charlotte', 'thorne', 'helen', 'allain', 'zanis', 'murad']),
    engage:       new Set(['bijan', 'krizzix', 'maloch', 'thane', 'lumburr', 'baldum', 'cresht', 'ybneth', 'toro', 'ormarr', 'omega', 'ata', 'wiro', 'arduin', 'mina', 'grakk', 'arum', 'wonderwoman', 'skud', 'volkath', 'qi', 'riktor', 'superman', 'enzo', 'tamyn', 'boltbaron', 'billow', 'lorion', 'gildur', 'darcy', 'astrid', 'errol', 'biron', 'xeniel', 'zephys']),
    peel:         new Set(['thane', 'zip', 'annette', 'lumburr', 'baldum', 'toro', 'ybneth', 'dolia', 'dyadia', 'helen', 'alice', 'teemee', 'chaugnar', 'sephera', 'bonnie', 'ishar', 'dirak', 'ilumia', 'mina', 'arum', 'aleister', 'wiro', 'arduin', 'ming', 'aya', 'rouie', 'xeniel']),
    disengage:    new Set(['annette', 'zip', 'rouie', 'chaugnar', 'thane', 'lumburr', 'baldum', 'dirak', 'alice', 'sephera', 'dolia', 'dyadia', 'ata', 'cresht', 'toro', 'ybneth', 'superman']),
    antiAD:       new Set(['stuart', 'mina', 'charlotte']),
    stealthReveal:new Set(['elsu', 'ilumia', 'lindis', 'krizzix', 'max']),
    ccImmune:     new Set(['chaugnar', 'toro', 'kilgroth', 'rourke', 'laville', 'zanis', 'yena', 'edras', 'marja', 'volkath', 'riktor', 'lauriel']),
    trueTankMelt: new Set(['hayate', 'florentino', 'lauriel', 'maloch', 'yorn', 'veres', 'tachi', 'allain', 'airi', 'bright', 'thorne', 'slimz']),
    objectiveShred: new Set(['fennik', 'elandorr', 'capheny', 'telannas', 'omen', 'kilgroth', 'rourke', 'valhein', 'goverra', 'teeri', 'yorn', 'thorne', 'laville', 'slimz', 'wisp', 'celica', 'hayate', 'violet', 'florentino', 'airi', 'edras', 'nakroth', 'omega', 'elsu', 'flowborn', 'lindis', 'bright']),
    antiShield:   new Set(['bright', 'thorne', 'slimz', 'hayate', 'florentino', 'lauriel', 'maloch', 'veres', 'yorn', 'tachi', 'allain', 'airi', 'omen', 'riktor', 'mina', 'thane', 'aleister', 'arduin', 'wonderwoman', 'zanis', 'astrid', 'ignis']),
    trueDmgExtra: new Set(['bright', 'thorne', 'slimz', 'ignis', 'astrid', 'hayate', 'florentino', 'lauriel', 'maloch', 'veres', 'tachi', 'allain', 'airi', 'omen', 'riktor', 'mina', 'thane', 'aleister', 'arduin', 'wonderwoman', 'zanis', 'yorn']),
    resetSnowball:new Set(['dolia', 'butterfly', 'quillen', 'tulen', 'billow', 'heino', 'sinestrea', 'yan', 'zata', 'zanis', 'evita', 'kaine', 'kriknak', 'valhein']),
    globalMacro:  new Set(['rouie', 'xeniel', 'max', 'bijan', 'ilumia', 'laville', 'superman']),
    protectEnabler: new Set(['teemee', 'zip', 'ming', 'aya', 'helen', 'dolia', 'dyadia', 'lumburr', 'annette', 'alice', 'thane', 'xeniel', 'sephera', 'chaugnar']),
    longRange:    new Set(['elsu', 'yue', 'iggy', 'kahlii', 'celica', 'telannas', 'violet', 'heino', 'preyta', 'ilumia', 'dirak', 'gildur', 'sephera', 'liliana', 'natalya', 'diaochan', 'azzenka', 'bonnie', 'ignis', 'annette', 'rouie', 'flowborn', 'erin', 'yorn', 'laville', 'slimz', 'thorne', 'teeri', 'wisp', 'fennik', 'lindis']),
    midRange:     new Set(['hayate', 'capheny', 'valhein', 'stuart', 'moren', 'raz', 'krixi', 'tulen', 'zata', 'lorion', 'lauriel', 'aleister', 'veera', 'darcy', 'ishar', 'mganga', 'jinna', 'theflash', 'marja', 'dolia', 'dyadia', 'helen', 'aya', 'ming', 'alice', 'krizzix', 'zip', 'teemee', 'elandorr']),
    pokeExtra:    new Set(['yue', 'iggy', 'elsu', 'violet', 'liliana', 'raz', 'kahlii', 'gildur', 'preyta', 'heino', 'edras', 'flowborn', 'erin', 'stuart', 'celica', 'sephera', 'ignis', 'krixi', 'theflash', 'murad', 'ryoma', 'marja', 'telannas', 'dyadia', 'annette']),
    siegeExtra:   new Set(['goverra', 'elsu', 'violet', 'kahlii', 'celica', 'telannas', 'fennik', 'omega', 'iggy', 'dirak', 'heino', 'preyta', 'valhein', 'edras', 'teeri', 'wisp']),
    burstExtra:   new Set(['evita', 'tamyn', 'boltbaron', 'billow', 'stuart', 'yue', 'yena', 'riktor', 'qi', 'zuka', 'murad', 'skud', 'amily', 'errol', 'aoi', 'keera', 'paine', 'kriknak', 'zill', 'enzo', 'butterfly', 'wukong', 'quillen', 'sinestrea', 'liliana', 'tulen', 'raz', 'krixi', 'zata', 'iggy', 'veera', 'natalya', 'darcy', 'diaochan', 'violet', 'thorne', 'elsu', 'bonnie', 'kaine', 'rourke']),
    dpsExtra:     new Set(['florentino', 'allain', 'kilgroth', 'lubu', 'veres', 'omen', 'tachi', 'airi', 'lauriel', 'kahlii', 'ignis', 'mganga', 'preyta', 'ishar', 'charlotte', 'biron', 'tamyn', 'edras', 'yan', 'zanis', 'bright', 'elandorr', 'fennik', 'lindis']),
    waveClearExtra: new Set(['elsu', 'goverra', 'iggy', 'kahlii', 'yue', 'heino', 'dirak', 'edras', 'teeri', 'wisp', 'valhein', 'fennik', 'preyta', 'natalya', 'krixi', 'liliana', 'tulen']),
    earlyPeak:    new Set(['ryoma', 'valhein', 'arum', 'biron', 'natalya', 'ormarr', 'rourke', 'elandorr', 'fennik', 'nakroth', 'aoi', 'paine', 'kriknak', 'tulen', 'kaine', 'bijan', 'elsu', 'grakk', 'baldum', 'superman', 'riktor', 'yena', 'florentino', 'tamyn', 'boltbaron', 'billow', 'dyadia', 'goverra', 'omega']),
    latePeak:     new Set(['yan', 'airi', 'lauriel', 'kilgroth', 'allain', 'wukong', 'bright', 'hayate', 'violet', 'capheny', 'thorne', 'laville', 'slimz', 'telannas', 'yorn', 'celica', 'wisp', 'moren', 'flowborn', 'heino', 'edras', 'evita', 'tamyn', 'dolia', 'helen', 'aya', 'rouie', 'zip', 'teemee', 'alice', 'liliana', 'iggy', 'yue', 'dirak', 'ilumia', 'kahlii', 'darcy', 'sephera', 'gildur', 'preyta', 'omen', 'taara', 'sinestrea', 'keera', 'murad', 'zanis', 'erin', 'teeri']),
    situationalFlex: new Set(['liliana', 'moren', 'wukong', 'lubu', 'amily', 'errol', 'astrid', 'kilgroth', 'dextra'])
  };

  function deriveWinCondition(hero, cc, combat, spikes) {
    if (hero.id === 'dolia') return 'ult-reset-teamfight';
    if (hero.id === 'rouie') return 'global-macro-warp';
    if (hero.id === 'dyadia' || hero.id === 'teemee') return 'gold-accel-snowball';
    if (combat.protectEnabler && !combat.engage) return 'protect-hypercarry';
    if (cc.suppress) return 'suppress-lock-pickoff';
    if (combat.tankShred && hero.roles.includes('Marksman')) return 'tank-shred-scaling';
    if (combat.tankShred) return 'true-duel-frontline';
    if (combat.siege && combat.poke) return 'poke-siege-objective';
    if (combat.poke && combat.range === 'long') return 'long-range-poke-zone';
    if (combat.resetSnowball && combat.dive) return 'dive-reset-snowball';
    if (combat.dive && combat.burst) return 'backline-dive-burst';
    if (combat.globalMacro) return 'global-macro-engage';
    if (combat.engage && cc.knockup) return 'aoe-knockup-teamfight';
    if (combat.engage) return 'frontline-engage-control';
    if (combat.peel && combat.disengage) return 'anti-dive-peel';
    if (spikes.late && hero.roles.includes('Marksman')) return 'late-hypercarry-dps';
    if (combat.objectiveShred) return 'fast-objective-tempo';
    if (hero.tags.includes('split-push')) return 'split-push-pressure';
    if (spikes.early) return 'early-tempo-snowball';
    return 'balanced-teamfight-control';
  }

  // Extract structured boolean & rich mechanical capabilities for every hero
  function extractKitProfile(hero) {
    const t = new Set(hero.tags);
    const id = hero.id;

    const suppress = SETS.suppression.has(id);
    const knockup = SETS.knockup.has(id);
    const silence = SETS.silence.has(id) || t.has('silence');
    const displacement = SETS.displacement.has(id);
    const zone = SETS.zone.has(id) || t.has('zone');
    const hardCC = suppress || knockup || displacement || hero.stats.cc >= 8 || SETS.hardCCExtra.has(id);
    const slow = hero.stats.cc >= 4 || t.has('cc') || t.has('zone') || ['violet', 'elsu', 'mganga', 'kilgroth', 'tulen'].includes(id);

    const cc = {
      hardCC,
      knockup,
      suppress,
      silence,
      slow,
      zone,
      displacement
    };

    const saveAlly = ['zip', 'teemee', 'xeniel', 'rouie', 'annette', 'lumburr', 'dolia', 'helen'].includes(id) || t.has('save');
    const disengagePeel = ['thane', 'annette', 'zip', 'baldum', 'lumburr', 'toro', 'ybneth', 'chaugnar', 'dyadia', 'dolia'].includes(id) || t.has('peel') || t.has('anti-dive');
    const engage = SETS.engage.has(id) || (hero.stats.teamfight >= 9 && hero.stats.cc >= 8);
    const peel = SETS.peel.has(id) || disengagePeel;
    const disengage = SETS.disengage.has(id);
    const dive = t.has('dive') || (hero.stats.mobility >= 9 && (hero.roles.includes('Assassin') || hero.roles.includes('Fighter')));
    const poke = t.has('poke') || t.has('long-range') || SETS.pokeExtra.has(id);
    const siege = hero.stats.push >= 9 || t.has('siege') || SETS.siegeExtra.has(id);
    const range = SETS.longRange.has(id) ? 'long' : (SETS.midRange.has(id) ? 'mid' : 'melee');
    const burst = t.has('burst') || SETS.burstExtra.has(id);
    const sustainedDps = t.has('dps') || hero.roles.includes('Marksman') || SETS.dpsExtra.has(id);
    const tankShred = SETS.trueTankMelt.has(id) || (hero.dmg === 'TRUE' && t.has('tank-shred'));
    const objectiveShred = SETS.objectiveShred.has(id) || t.has('objective');
    const antiHeal = id === 'max' || t.has('anti-heal');
    const antiShield = hero.dmg === 'TRUE' || SETS.antiShield.has(id);
    const trueDamage = hero.dmg === 'TRUE' || SETS.trueDmgExtra.has(id);
    const resetSnowball = SETS.resetSnowball.has(id) || t.has('reset') || t.has('snowball');
    const globalMacro = SETS.globalMacro.has(id) || t.has('global') || t.has('macro');
    const protectEnabler = SETS.protectEnabler.has(id);

    const combat = {
      engage,
      peel,
      disengage,
      dive,
      poke,
      siege,
      range,
      burst,
      sustainedDps,
      tankShred,
      objectiveShred,
      antiHeal,
      antiShield,
      trueDamage,
      resetSnowball,
      globalMacro,
      protectEnabler
    };

    const early = hero.stats.early >= 9 || SETS.earlyPeak.has(id);
    const late = hero.stats.late >= 9 || SETS.latePeak.has(id);
    const mid = (hero.stats.early >= 7 && hero.stats.late >= 7) || (!early && !late) || (hero.stats.teamfight >= 8 && !early);
    let window = 'mid';
    if (early && late) window = 'all';
    else if (early && mid && !late) window = 'early-mid';
    else if (!early && mid && late) window = 'mid-late';
    else if (early && !late) window = 'early';
    else if (late && !early) window = 'late';

    const spikes = {
      early,
      mid,
      late,
      window
    };

    const lanes = hero.lanes.slice();
    const flexLane = lanes.length >= 2 || t.has('flex');
    let viability = 0;
    if (lanes.length >= 3) viability = 3;
    else if (lanes.length === 2) viability = SETS.situationalFlex.has(id) ? 1 : 2;
    else if (t.has('flex')) viability = 1;

    const flex = {
      lanes,
      flexLane,
      viability
    };

    const teamStealth = id === 'krizzix';
    const stealthDive = t.has('stealth') && !hero.roles.includes('Support');
    const ccImmune = SETS.ccImmune.has(id) || t.has('cc-immune') || t.has('cleanse');
    const aoeEngage = hero.stats.teamfight >= 9 && hero.stats.cc >= 8;
    const hyperScale = hero.stats.late >= 9 && (hero.roles.includes('Marksman') || t.has('hypercarry') || t.has('scaling'));
    const earlyInvade = hero.stats.early >= 9;
    const waveClear = hero.roles.includes('Mage') || t.has('waveclear') || SETS.waveClearExtra.has(id);
    const sustainDrain = t.has('heal') || t.has('sustain');
    const goldAccel = ['teemee', 'dyadia'].includes(id);
    const longPoke = t.has('poke') || t.has('long-range');

    const mech = {
      // Preserved 22 legacy boolean flags
      suppression:    suppress,
      resetUlt:       id === 'dolia',
      saveAlly,
      globalMacro,
      antiAD:         SETS.antiAD.has(id),
      projectileWall: id === 'dirak',
      antiHeal,
      stealthReveal:  SETS.stealthReveal.has(id) || t.has('vision') || t.has('anti-stealth'),
      ccImmune,
      trueTankMelt:   tankShred,
      aoeEngage,
      disengagePeel,
      hyperScale,
      earlyInvade,
      towerSiege:     hero.stats.push >= 9 || t.has('siege'),
      waveClear,
      flexLane,
      stealthDive,
      sustainDrain,
      goldAccel,
      longPoke,
      diveThreat:     dive,
      // Enriched flat mirrors for direct downstream consumption
      teamStealth,
      hardCC,
      knockup,
      silence,
      slow,
      zoneControl:    zone,
      displacement,
      hardEngage:     engage,
      pickoff:        t.has('pickoff') || t.has('hook') || suppress,
      burst,
      sustainedDps,
      longRange:      range === 'long',
      objectiveShred,
      antiShield,
      trueDamage,
      resetSnowball,
      protectEnabler,
      spikeEarly:     early,
      spikeMid:       mid,
      spikeLate:      late,
      spikeWindow:    window,
      flexViability:  viability
    };

    const winCondition = deriveWinCondition(hero, cc, combat, spikes);
    return { winCondition, cc, combat, spikes, flex, mech };
  }

  const KIT_MAP = {};
  ns.HEROES.forEach((h) => {
    const base = EXPLICIT_KITS[h.id];
    if (!base) {
      throw new Error(`[HeroKits] Missing explicit kit entry for hero: ${h.id}`);
    }
    const profile = extractKitProfile(h);
    KIT_MAP[h.id] = {
      badge: base.badge,
      role: base.role,
      winCondition: profile.winCondition,
      cc: profile.cc,
      combat: profile.combat,
      spikes: profile.spikes,
      flex: profile.flex,
      mech: profile.mech
    };
  });

  // Mechanic filter pills for Hero Pool (replaces fake S+ tier filter!)
  const MECHANIC_FILTERS = [
    { id: 'FLEX', label: '🔀 Flex หลายเลน', test: (h, k) => k.mech.flexLane },
    { id: 'LOCK', label: '🔒 ล็อก/กันล้วง', test: (h, k) => k.mech.suppression || k.mech.disengagePeel },
    { id: 'TRUE', label: '⚔️ ละลายแทงก์', test: (h, k) => k.mech.trueTankMelt || h.dmg === 'TRUE' },
    { id: 'POKE', label: '🎯 โป๊ก/กันบ้าน', test: (h, k) => k.mech.longPoke || k.mech.towerSiege }
  ];

  ns.HeroKits = {
    KIT_MAP,
    MECHANIC_FILTERS,
    getKit(id) {
      return KIT_MAP[id] || {
        badge: 'Flex',
        role: '',
        winCondition: '',
        cc: {},
        combat: {},
        spikes: {},
        flex: {},
        mech: {}
      };
    }
  };
})(window.RovDraft);
