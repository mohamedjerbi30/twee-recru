const Candidate = require('../src/modules/recruitment/candidate.model');
const InternshipApplication = require('../src/modules/recruitment/internship-application.model');

// Every recommendation the AI service can send must be storable, otherwise the report is lost.
const RECOMMENDATIONS = ['STRONGLY_RECOMMENDED', 'RECOMMENDED', 'TO_REVIEW', 'NOT_RECOMMENDED', 'ABANDONED'];

describe.each([['Candidate', Candidate], ['InternshipApplication', InternshipApplication]])('%s', (_, Model) => {
    test.each(RECOMMENDATIONS)('accepts recommendation %s', (recommendation) => {
        const errors = new Model({ interviewReport: { score: 0, recommendation } }).validateSync()?.errors || {};
        expect(errors['interviewReport.recommendation']).toBeUndefined();
    });
});
