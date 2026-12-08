/*
 * Siqaiah (سقاية) demo — store data.
 * Mirrors the "Catalog" and "Delivery zones" tabs of the planning sheet.
 * Prices are indicative (2023 survey or estimates): replace them with 2026 supplier prices.
 * Loaded as a plain script (not fetched) so the demo also works when index.html is opened from disk.
 * server.js reads this same file. Interface text lives in js/text.js.
 */
window.SIQ_DATA = {
  currency: { ar: 'ر.س', en: 'SAR' },
  vatRate: 0.15,
  delivery: {
    fee: 10,              // SAR, for orders under the free threshold
    freeFromCartons: 5,   // free delivery from this many cartons
    sameDayCutoffHour: 14 // order before 2 pm (Riyadh time) for same-day delivery
  },
  slots: [
    { id: 's1', startHour: 8, ar: '8 – 11 صباحًا', en: '8 – 11 am' },
    { id: 's2', startHour: 12, ar: '12 – 3 ظهرًا', en: '12 – 3 pm' },
    { id: 's3', startHour: 16, ar: '4 – 7 مساءً', en: '4 – 7 pm' },
    { id: 's4', startHour: 19, ar: '7 – 10 مساءً', en: '7 – 10 pm' }
  ],
  categories: [
    { id: 'c330', ar: 'كراتين 330 مل', en: '330 ml cartons', icon: 'box' },
    { id: 'c200', ar: '200 مل للمساجد', en: '200 ml for mosques', icon: 'mosque' },
    { id: 'offers', ar: 'العروض', en: 'Offers', icon: 'tag' },
    { id: 'subs', ar: 'الاشتراكات', en: 'Subscriptions', icon: 'repeat' }
  ],
  brands: {
    nova:    { ar: 'نوفا', en: 'Nova', tint: '#BFE6EC' },
    berain:  { ar: 'بيرين', en: 'Berain', tint: '#C9DDF2' },
    ival:    { ar: 'إيفال', en: 'Ival', tint: '#CDEBDF' },
    nestle:  { ar: 'نستله بيور لايف', en: 'Nestlé Pure Life', tint: '#D9E4F5' },
    oska:    { ar: 'أوسكا', en: 'Oska', tint: '#E3DDF3' },
    safa:    { ar: 'صفا مكة', en: 'Safa Makkah', tint: '#CFEFF3' },
    aquafina:{ ar: 'أكوافينا', en: 'Aquafina', tint: '#CFE0F7' },
    hana:    { ar: 'هنا', en: 'Hana', tint: '#F1E3C4' },
    naqi:    { ar: 'نقي', en: 'Naqi', tint: '#D6EEF0' },
    sahtain: { ar: 'صحتين', en: 'Sahtain', tint: '#DDEFD2' },
    mana:    { ar: 'مانا', en: 'Mana', tint: '#F3D9D2' }
  },
  // cartons = cartons delivered per unit bought (bundles hold several)
  // role: anchor | premium | margin | mosque | bundle | subscription
  products: [
    { id: 'NOV-330-40', brand: 'nova', cat: 'c330', role: 'anchor', price: 21.85, cartons: 1, pack: { ar: '40 عبوة × 330 مل', en: '40 × 330 ml' }, name: { ar: 'مياه نوفا 330 مل', en: 'Nova water 330 ml' }, best: true, priceBasis: '2023 survey' },
    { id: 'BER-330-40', brand: 'berain', cat: 'c330', role: 'premium', price: 21.85, cartons: 1, pack: { ar: '40 عبوة × 330 مل', en: '40 × 330 ml' }, name: { ar: 'مياه بيرين 330 مل', en: 'Berain water 330 ml' }, best: true, priceBasis: '2023 survey' },
    { id: 'IVA-330-40', brand: 'ival', cat: 'c330', role: 'anchor', price: 20.50, cartons: 1, pack: { ar: '40 عبوة × 330 مل', en: '40 × 330 ml' }, name: { ar: 'مياه إيفال 330 مل', en: 'Ival water 330 ml' }, best: true, priceBasis: '2023 survey' },
    { id: 'NES-330-40', brand: 'nestle', cat: 'c330', role: 'premium', price: 20.15, cartons: 1, pack: { ar: '40 عبوة × 330 مل', en: '40 × 330 ml' }, name: { ar: 'مياه نستله بيور لايف 330 مل', en: 'Nestlé Pure Life 330 ml' }, priceBasis: '2023 survey' },
    { id: 'OSK-330-40', brand: 'oska', cat: 'c330', role: 'anchor', price: 18.00, cartons: 1, pack: { ar: '40 عبوة × 330 مل', en: '40 × 330 ml' }, name: { ar: 'مياه أوسكا 330 مل', en: 'Oska water 330 ml' }, priceBasis: '2023 survey' },
    { id: 'SAF-330-40', brand: 'safa', cat: 'c330', role: 'anchor', price: 17.50, cartons: 1, pack: { ar: '40 عبوة × 330 مل', en: '40 × 330 ml' }, name: { ar: 'مياه صفا مكة 330 مل', en: 'Safa Makkah water 330 ml' }, priceBasis: 'Estimate' },
    { id: 'AQF-330-40', brand: 'aquafina', cat: 'c330', role: 'anchor', price: 19.50, cartons: 1, pack: { ar: '40 عبوة × 330 مل', en: '40 × 330 ml' }, name: { ar: 'مياه أكوافينا 330 مل', en: 'Aquafina 330 ml' }, priceBasis: 'Estimate' },
    { id: 'HAN-330-40', brand: 'hana', cat: 'c330', role: 'anchor', price: 15.00, cartons: 1, pack: { ar: '40 عبوة × 330 مل', en: '40 × 330 ml' }, name: { ar: 'مياه هنا 330 مل', en: 'Hana water 330 ml' }, best: true, priceBasis: '2023 survey' },
    { id: 'NAQ-330-40', brand: 'naqi', cat: 'c330', role: 'margin', price: 17.00, cartons: 1, pack: { ar: '40 عبوة × 330 مل', en: '40 × 330 ml' }, name: { ar: 'مياه نقي 330 مل', en: 'Naqi water 330 ml' }, priceBasis: '2023 survey' },
    { id: 'SAH-330-40', brand: 'sahtain', cat: 'c330', role: 'margin', price: 15.40, cartons: 1, pack: { ar: '40 عبوة × 330 مل', en: '40 × 330 ml' }, name: { ar: 'مياه صحتين 330 مل', en: 'Sahtain water 330 ml' }, priceBasis: '2023 survey' },
    { id: 'MAN-330-40', brand: 'mana', cat: 'c330', role: 'margin', price: 13.00, cartons: 1, pack: { ar: '40 عبوة × 330 مل', en: '40 × 330 ml' }, name: { ar: 'مياه مانا 330 مل', en: 'Mana water 330 ml' }, priceBasis: '2023 survey' },
    { id: 'NOV-200-48', brand: 'nova', cat: 'c200', role: 'mosque', price: 18.50, cartons: 1, pack: { ar: '48 عبوة × 200 مل', en: '48 × 200 ml' }, name: { ar: 'مياه نوفا 200 مل', en: 'Nova water 200 ml' }, priceBasis: 'Estimate' },
    { id: 'HAN-200-48', brand: 'hana', cat: 'c200', role: 'mosque', price: 13.00, cartons: 1, pack: { ar: '48 عبوة × 200 مل', en: '48 × 200 ml' }, name: { ar: 'مياه هنا 200 مل', en: 'Hana water 200 ml' }, priceBasis: 'Estimate' },
    { id: 'MAN-200-48', brand: 'mana', cat: 'c200', role: 'mosque', price: 11.00, cartons: 1, pack: { ar: '48 عبوة × 200 مل', en: '48 × 200 ml' }, name: { ar: 'مياه مانا 200 مل', en: 'Mana water 200 ml' }, priceBasis: 'Estimate' },
    { id: 'OFR-MAN-20P5', brand: 'mana', cat: 'offers', role: 'bundle', price: 260.00, cartons: 25, pack: { ar: '25 كرتون بسعر 20', en: '25 cartons for the price of 20' }, name: { ar: 'عرض الانطلاق: مانا 330 مل، 20 + 5 مجانًا', en: 'Launch offer: Mana 330 ml, 20 + 5 free' }, badge: { ar: 'عرض الانطلاق', en: 'Launch offer' }, noTiers: true, priceBasis: '20 × Mana 330' },
    { id: 'OFR-SAH-10P2', brand: 'sahtain', cat: 'offers', role: 'bundle', price: 154.00, cartons: 12, pack: { ar: '12 كرتون بسعر 10', en: '12 cartons for the price of 10' }, name: { ar: 'باقة العائلة: صحتين 330 مل، 10 + 2 مجانًا', en: 'Family pack: Sahtain 330 ml, 10 + 2 free' }, badge: { ar: 'باقة العائلة', en: 'Family pack' }, noTiers: true, priceBasis: '10 × Sahtain 330' },
    { id: 'SQY-MAN-10', brand: 'mana', cat: 'c200', role: 'mosque', price: 110.00, cartons: 10, pack: { ar: '10 كراتين × 48 عبوة 200 مل', en: '10 cartons × 48 × 200 ml' }, name: { ar: 'سقيا مسجد: 10 كراتين مانا 200 مل', en: 'Mosque Siqaya: 10 × Mana 200 ml' }, badge: { ar: 'سقيا', en: 'Siqaya' }, noTiers: true, mosquePack: true, priceBasis: '10 × Mana 200' },
    { id: 'SUB-NOV-6', brand: 'nova', cat: 'subs', role: 'subscription', price: 124.50, cartons: 6, pack: { ar: '6 كراتين كل شهر', en: '6 cartons every month' }, name: { ar: 'اشتراك شهري: 6 كراتين نوفا 330 مل', en: 'Monthly subscription: 6 × Nova 330 ml' }, badge: { ar: 'وفّر 5%', en: 'Save 5%' }, noTiers: true, subscription: true, priceBasis: '6 × Nova 330 less 5%' }
  ],
  // Coverage. live:true can take orders now; the rest show "coming soon".
  zones: [
    { id: 'salamah', city: 'jeddah', ar: 'السلامة', en: 'Al-Salamah', phase: 1, live: true, opens: { ar: 'متاح الآن', en: 'Open now' } },
    { id: 'marwah', city: 'jeddah', ar: 'المروة', en: 'Al-Marwah', phase: 1, live: true, opens: { ar: 'متاح الآن', en: 'Open now' } },
    { id: 'rawdah', city: 'jeddah', ar: 'الروضة', en: 'Al-Rawdah', phase: 1, live: true, opens: { ar: 'متاح الآن', en: 'Open now' } },
    { id: 'zahra', city: 'jeddah', ar: 'الزهراء', en: 'Al-Zahra', phase: 2, live: false, opens: { ar: 'أبريل 2027', en: 'April 2027' } },
    { id: 'safa', city: 'jeddah', ar: 'الصفا', en: 'Al-Safa', phase: 2, live: false, opens: { ar: 'أبريل 2027', en: 'April 2027' } },
    { id: 'nahda', city: 'jeddah', ar: 'النهضة', en: 'Al-Nahda', phase: 2, live: false, opens: { ar: 'أبريل 2027', en: 'April 2027' } },
    { id: 'batha', city: 'makkah', ar: 'بطحاء قريش', en: 'Batha Quraish', phase: 3, live: false, opens: { ar: 'يوليو 2027', en: 'July 2027' } },
    { id: 'shawqiyah', city: 'makkah', ar: 'الشوقية', en: 'Al-Shawqiyah', phase: 3, live: false, opens: { ar: 'يوليو 2027', en: 'July 2027' } },
    { id: 'aziziyah', city: 'makkah', ar: 'العزيزية', en: 'Al-Aziziyah', phase: 3, live: false, opens: { ar: 'يوليو 2027', en: 'July 2027' } }
  ],
  cities: {
    jeddah: { ar: 'جدة', en: 'Jeddah' },
    makkah: { ar: 'مكة المكرمة', en: 'Makkah' }
  }
};
