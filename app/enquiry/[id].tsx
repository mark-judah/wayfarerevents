import { requireRole } from '@/src/composition/require-role';
import { serverScreen } from '@/src/composition/server-screen';
import { EnquiryDetailScreen } from '@/src/tenants/wayfarer/features/enquiries/EnquiryDetailScreen';
import { canViewEnquiries } from '@/src/tenants/wayfarer/navigation';

export default requireRole(canViewEnquiries, serverScreen('Enquiry', EnquiryDetailScreen));
