import { 
    Model, 
    Blueprint, 
    Column, 
    HasMany, 
    BelongsTo, 
    T
} from 'tspace-mysql';

const users = [
  {
    id: 1,
    uuid: "a709d5f4-fa99-11f1-82b8-0242ac1a0002",
    first_name: "demo",
    last_name: "test",
    username: "root",
    email: "demo.root@example.test",
    phone: "000-000-0001",
    gender: "MALE",
    date_of_birth: "1990-05-15",
    address: "123 Fictional Road",
    city: "Bangkok",
    province: "Bangkok",
    postal_code: "10000",
    country: "Thailand",
    company: "Eat Tech",
    position: "Backend Eatper",
    department: "root master",
    salary: 65000.00,
    national_id: "0000000000001",
    passport_number: "FAKE-PASS-0001",
    bank_name: "Mock Bank",
    bank_account: "0000000001",
    credit_card: "****-****-****-0001",
    password_hash: "root",
    mfa_enabled: true,
    mfa_secret: "[FAKE-MFA-001]",
    blood_type: "A",
    medical_conditions: ["None"],
    allergies: ["None"],
    consent_marketing: true,
    consent_data_processing: true,
    status: "ACTIVE",
    created_at: "2026-12-18 04:15:26",
    updated_at: "2026-12-25 04:51:03",
  },
  {
    id: 2,
    uuid: "a709f311-fa99-11f1-82b8-0242ac1a0002",
    first_name: "Somsri",
    last_name: "Sukjai",
    username: "somsri02",
    email: "somsri@example.test",
    phone: "000-000-0002",
    gender: "FEMALE",
    date_of_birth: "1995-08-20",
    address: "456 Fictional Road",
    city: "Chiang Mai",
    province: "Chiang Mai",
    postal_code: "50000",
    country: "Thailand",
    company: "Demo Finance",
    position: "Accountant",
    department: "Finance",
    salary: 45000.00,
    national_id: "0000000000002",
    passport_number: "FAKE-PASS-0002",
    bank_name: "Demo Bank",
    bank_account: "0000000002",
    credit_card: "****-****-****-0002",
    password_hash: "[REDACTED-TEST-HASH-002]",
    mfa_enabled: false,
    mfa_secret: null,
    blood_type: "B",
    medical_conditions: ["Asthma"],
    allergies: ["Dust"],
    consent_marketing: false,
    consent_data_processing: true,
    status: "ACTIVE",
    created_at: "2026-12-18 04:15:26",
    updated_at: "2026-12-18 04:15:26",
  },
  {
    id: 3,
    uuid: "a709f6a6-fa99-11f1-82b8-0242ac1a0002",
    first_name: "Thanakorn",
    last_name: "Meesuk",
    username: "thanakorn03",
    email: "thanakorn@example.test",
    phone: "000-000-0003",
    gender: "MALE",
    date_of_birth: "1988-02-10",
    address: "789 Fictional Road",
    city: "Nonthaburi",
    province: "Nonthaburi",
    postal_code: "11000",
    country: "Thailand",
    company: "Mock Digital",
    position: "IT Manager",
    department: "IT",
    salary: 95000.00,
    national_id: "0000000000003",
    passport_number: "FAKE-PASS-0003",
    bank_name: "Mock Bank",
    bank_account: "0000000003",
    credit_card: "****-****-****-0003",
    password_hash: "[REDACTED-TEST-HASH-003]",
    mfa_enabled: true,
    mfa_secret: "[FAKE-MFA-003]",
    blood_type: "O",
    medical_conditions: ["Hypertension"],
    allergies: ["None"],
    consent_marketing: true,
    consent_data_processing: true,
    status: "ACTIVE",
    created_at: "2026-12-18 04:15:26",
    updated_at: "2026-12-18 04:15:26",
  },
  {
    id: 4,
    uuid: "a709f81c-fa99-11f1-82b8-0242ac1a0002",
    first_name: "Pimchanok",
    last_name: "Wongsa",
    username: "pimchanok04",
    email: "pimchanok@example.test",
    phone: "000-000-0004",
    gender: "FEMALE",
    date_of_birth: "1998-11-25",
    address: "101 Fictional Road",
    city: "Khon Kaen",
    province: "Khon Kaen",
    postal_code: "40000",
    country: "Thailand",
    company: "Example Health",
    position: "Nurse",
    department: "Healthcare",
    salary: 38000.00,
    national_id: "0000000000004",
    passport_number: "FAKE-PASS-0004",
    bank_name: "Demo Bank",
    bank_account: "0000000004",
    credit_card: "****-****-****-0004",
    password_hash: "[REDACTED-TEST-HASH-004]",
    mfa_enabled: false,
    mfa_secret: null,
    blood_type: "AB",
    medical_conditions: ["None"],
    allergies: ["Penicillin"],
    consent_marketing: false,
    consent_data_processing: true,
    status: "ACTIVE",
    created_at: "2026-12-18 04:15:26",
    updated_at: "2026-12-18 04:15:26",
  },
  {
    id: 5,
    uuid: "a709fa29-fa99-11f1-82b8-0242ac1a0002",
    first_name: "Nattapong",
    last_name: "Srisuk",
    username: "nattapong05",
    email: "nattapong@example.test",
    phone: "000-000-0005",
    gender: "MALE",
    date_of_birth: "1985-06-30",
    address: "202 Fictional Road",
    city: "Phuket",
    province: "Phuket",
    postal_code: "83000",
    country: "Thailand",
    company: "Demo Trading",
    position: "Sales Director",
    department: "Sales",
    salary: 120000.00,
    national_id: "0000000000005",
    passport_number: "FAKE-PASS-0005",
    bank_name: "Mock Bank",
    bank_account: "0000000005",
    credit_card: "****-****-****-0005",
    password_hash: "[REDACTED-TEST-HASH-005]",
    mfa_enabled: true,
    mfa_secret: "[FAKE-MFA-005]",
    blood_type: "A",
    medical_conditions: ["Diabetes"],
    allergies: ["Seafood"],
    consent_marketing: true,
    consent_data_processing: true,
    status: "ACTIVE",
    created_at: "2026-12-18 04:15:26",
    updated_at: "2026-12-18 04:15:26",
  }
]

class User extends Model {
  
  protected boot () {
    
    this.useUUID();
    this.useTimestamp();

    const dbUsers = users.map((user) => ({
      ...user,
      medical_conditions: JSON.stringify(user.medical_conditions),
      allergies: JSON.stringify(user.allergies),
    }));

    this.whenCreatingTable(async () => {
      await new User()
      .dd()
      .createMultiple(dbUsers as any[])
      .save()
      .catch(err => console.log(err))
    })
  }

  @Column(() => Blueprint.int().primary().autoIncrement()) 
  public id !: number; 

  @Column(() => Blueprint.char(36).notNull().unique()) 
  public uuid !: string; 

  @Column(() => Blueprint.varchar(100).notNull()) 
  public first_name !: string; 

  @Column(() => Blueprint.varchar(100).notNull()) 
  public last_name !: string; 

  @Column(() => Blueprint.varchar(100).notNull().unique()) 
  public username !: string; 

  @Column(() => Blueprint.varchar(255).notNull().unique()) 
  public email !: string; 

  @Column(() => Blueprint.varchar(30).null()) 
  public phone !: string; 

  @Column(() => Blueprint.enum('MALE','FEMALE','OTHER').null()) 
  public gender !: 'MALE' | 'FEMALE' | 'OTHER'; 

  @Column(() => Blueprint.date().null()) 
  public date_of_birth !: string; 

  @Column(() => Blueprint.text().null()) 
  public address !: string; 

  @Column(() => Blueprint.varchar(100).null()) 
  public city !: string; 

  @Column(() => Blueprint.varchar(100).null()) 
  public province !: string; 

  @Column(() => Blueprint.varchar(10).null()) 
  public postal_code !: string; 

  @Column(() => Blueprint.varchar(100).null().default('Thailand')) 
  public country !: string; 

  @Column(() => Blueprint.varchar(150).null()) 
  public company !: string; 

  @Column(() => Blueprint.varchar(150).null()) 
  public position !: string; 

  @Column(() => Blueprint.varchar(100).null()) 
  public department !: string; 

  @Column(() => Blueprint.float(12,2).null()) 
  public salary !: string; 

  @Column(() => Blueprint.varchar(30).null()) 
  public national_id !: string; 

  @Column(() => Blueprint.varchar(30).null()) 
  public passport_number !: string; 

  @Column(() => Blueprint.varchar(100).null()) 
  public bank_name !: string; 

  @Column(() => Blueprint.varchar(50).null()) 
  public bank_account !: string; 

  @Column(() => Blueprint.varchar(30).null()) 
  public credit_card !: string; 

  @Column(() => Blueprint.varchar(255).null()) 
  public password_hash !: string; 

  @Column(() => Blueprint.boolean().null().default(0)) 
  public mfa_enabled !: number; 

  @Column(() => Blueprint.varchar(100).null()) 
  public mfa_secret !: string; 

  @Column(() => Blueprint.varchar(5).null()) 
  public blood_type !: string; 

  @Column(() => Blueprint.json().null()) 
  public medical_conditions !: string; 

  @Column(() => Blueprint.json().null()) 
  public allergies !: string; 

  @Column(() => Blueprint.boolean().null().default(0)) 
  public consent_marketing !: number; 

  @Column(() => Blueprint.boolean().null().default(0)) 
  public consent_data_processing !: number; 

  @Column(() => Blueprint.enum('ACTIVE','INACTIVE','SUSPENDED').null().default('ACTIVE')) 
  public status !: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED'; 

  @Column(() => Blueprint.timestamp().null()) 
  public created_at !: Date | null; 

  @Column(() => Blueprint.timestamp().null()) 
  public updated_at !: Date | null;

}

export { User }
export default User