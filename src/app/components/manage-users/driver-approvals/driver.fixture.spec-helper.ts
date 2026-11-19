import { DriverDetail } from '../../../types/driver.type';

export const HOST = 'https://zego.premiumasp.net';

/** نفس شكل رد GET /api/Dashboard/driver/100 الحقيقي (بالحالات الشاذة فيه). */
export const DRIVER_100: DriverDetail = {
  id: 100,
  name: 'Abd Alaziz Omar',
  phone: '01025595973',
  address: 'سوهاج',
  licenseExpiryDate: '2027-04-03',
  driverLicenseExpiryDate: '0001-01-01',
  licenseImageUrl: `${HOST}//Images/DriversLicense/front.jpg`,
  driverLicenseImageUrl: `${HOST}/`,
  nationalId: '29209052601016',
  nationalIdImageUrlFront: `${HOST}//Images/DriversId/front.jpg`,
  nationalIdImageUrlBehind: `${HOST}/9927127`,
  government: null,
  carModel: 'حلاوة اكسبريس',
  carYear: '2020',
  carNumber: '9576',
  carColor: '0xFFDC143C',
  carImgUrl: `${HOST}//Images/DriversCar/car.jpg`,
  carLicenseUrl: `${HOST}//Images/DriverCarLicense/back.jpg`,
  driverProfile: `${HOST}//Images/DriversProfile/me.jpg`,
  carType: 'Motorcycle',
  gender: 'Male',
  createdAt: '2026-02-24T13:41:11.4609166Z',
  isActive: true,
  profitPercentage: 100,
  debt: 0,
  wallet: 0,
  averageRating: 0,
};
