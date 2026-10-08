import { Link } from 'react-router-dom';

const NotFoundPage = () => (
  <section className='mx-auto max-w-3xl text-center'>
    <h1 className='text-3xl font-semibold tracking-tightest text-default'>
      404
    </h1>
    <p className='mt-2 text-secondary'>Kjo faqe nuk ekziston.</p>
    <Link
      to='/'
      className='mt-4 inline-block font-medium text-primary-fg underline-offset-4 hover:underline'
    >
      Kthehu në fillim
    </Link>
  </section>
);

export default NotFoundPage;
